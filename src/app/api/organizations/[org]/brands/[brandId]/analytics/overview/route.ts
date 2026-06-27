import { NextResponse } from "next/server";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { getBrandKpis, getScoreBreakdown } from "@/lib/analytics/brand";
import { getCompetitorLeaderboard } from "@/lib/analytics/competitors";
import { db } from "@/lib/db";
import {
  visibilitySnapshots,
  trendEvents,
  googleAiScans,
  gapRecords,
  promptRuns,
  prompts,
  answerAnalyses,
  sourceEntities,
  promptSnapshots,
  competitorSnapshots as compSnap,
  competitors,
} from "@/lib/db/schema";
import { eq, and, gte, desc, inArray, count } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const url = new URL(req.url);
    const days = parseInt(url.searchParams.get("days") ?? "30");
    const snapDays = Math.max(days, 90);
    const dateTo = new Date();
    const dateFrom = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const dateFrom90 = new Date(Date.now() - snapDays * 24 * 60 * 60 * 1000);

    const filter = { brandId, dateFrom, dateTo };

    // ── Core existing queries ────────────────────────────────────────────────
    const [kpis, competitorLeaderboard, snapshots, events, aioStats, openGaps] =
      await Promise.all([
        getBrandKpis(filter),
        getCompetitorLeaderboard(filter),
        db
          .select()
          .from(visibilitySnapshots)
          .where(
            and(
              eq(visibilitySnapshots.brandId, brandId),
              gte(visibilitySnapshots.date, dateFrom90)
            )
          )
          .orderBy(visibilitySnapshots.date)
          .limit(snapDays),
        db
          .select()
          .from(trendEvents)
          .where(
            and(
              eq(trendEvents.brandId, brandId),
              gte(trendEvents.date, dateFrom)
            )
          )
          .orderBy(desc(trendEvents.date))
          .limit(10),
        db
          .select()
          .from(googleAiScans)
          .where(
            and(
              eq(googleAiScans.brandId, brandId),
              gte(googleAiScans.scannedAt, dateFrom90)
            )
          )
          .orderBy(desc(googleAiScans.scannedAt))
          .limit(60),
        db
          .select({ c: count() })
          .from(gapRecords)
          .where(
            and(
              eq(gapRecords.brandId, brandId),
              eq(gapRecords.status, "open")
            )
          ),
      ]);

    // ── Competitor snapshots (90-day time series) ────────────────────────────
    const compList = await db
      .select()
      .from(competitors)
      .where(eq(competitors.brandId, brandId))
      .limit(5);

    const compIds = compList.map((c) => c.id);
    const allCompSnaps =
      compIds.length > 0
        ? await db
            .select()
            .from(compSnap)
            .where(
              and(
                eq(compSnap.brandId, brandId),
                inArray(compSnap.competitorId, compIds),
                gte(compSnap.date, dateFrom90)
              )
            )
            .orderBy(compSnap.date)
        : [];

    const competitorSnapshotSeries = compList.map((c) => ({
      competitorId: c.id,
      competitorName: c.name,
      data: allCompSnaps
        .filter((s) => s.competitorId === c.id)
        .map((s) => ({
          date: s.date,
          mentionRate: s.mentionRate,
          shareOfVoice: s.shareOfVoice,
        })),
    }));

    // ── Top 10 source entities ───────────────────────────────────────────────
    const topSources = await db
      .select({
        domain: sourceEntities.domain,
        sourceType: sourceEntities.sourceType,
        appearanceCount: sourceEntities.appearanceCount,
        brandAppearanceCount: sourceEntities.brandAppearanceCount,
        competitorAppearanceCount: sourceEntities.competitorAppearanceCount,
      })
      .from(sourceEntities)
      .where(eq(sourceEntities.brandId, brandId))
      .orderBy(desc(sourceEntities.appearanceCount))
      .limit(10);

    // ── Top 10 prompts by mention rate (from latest promptSnapshots) ─────────
    const brandPromptRows = await db
      .select({ id: prompts.id, text: prompts.text, intentType: prompts.intentType })
      .from(prompts)
      .where(eq(prompts.brandId, brandId))
      .limit(100);

    const brandPromptIds = brandPromptRows.map((p) => p.id);
    const promptById = Object.fromEntries(brandPromptRows.map((p) => [p.id, p]));

    const latestPromptSnaps =
      brandPromptIds.length > 0
        ? await db
            .select()
            .from(promptSnapshots)
            .where(
              and(
                eq(promptSnapshots.brandId, brandId),
                inArray(promptSnapshots.promptId, brandPromptIds),
                gte(promptSnapshots.date, dateFrom)
              )
            )
            .orderBy(desc(promptSnapshots.date))
        : [];

    // Aggregate per promptId: take the latest snapshot per prompt
    const latestByPrompt = new Map<string, typeof latestPromptSnaps[0]>();
    for (const snap of latestPromptSnaps) {
      if (!latestByPrompt.has(snap.promptId)) {
        latestByPrompt.set(snap.promptId, snap);
      }
    }

    // Need mentionRateDelta: compare latest to one before
    const prevByPrompt = new Map<string, typeof latestPromptSnaps[0]>();
    for (const snap of latestPromptSnaps) {
      if (latestByPrompt.get(snap.promptId)?.id === snap.id) continue;
      if (!prevByPrompt.has(snap.promptId)) {
        prevByPrompt.set(snap.promptId, snap);
      }
    }

    const topPrompts = Array.from(latestByPrompt.entries())
      .map(([promptId, snap]) => {
        const prev = prevByPrompt.get(promptId);
        const meta = promptById[promptId];
        return {
          promptId,
          text: meta?.text ?? "",
          intentType: meta?.intentType ?? null,
          mentionRate: snap.mentionRate,
          avgRank: snap.avgRank,
          topCompetitor: snap.topCompetitor,
          mentionRateDelta: prev != null ? snap.mentionRate - prev.mentionRate : null,
        };
      })
      .sort((a, b) => b.mentionRate - a.mentionRate)
      .slice(0, 10);

    // ── Recent runs (last 20 completed, joined with analysis + prompt) ───────
    let recentRuns: {
      runId: string;
      promptText: string;
      model: string | null;
      providerKey: string | null;
      executionCountry: string | null;
      brandMentioned: boolean;
      brandRank: number | null;
      brandRecommended: boolean;
      competitorsMentionedJson: string[] | null;
      sourceDomainsJson: string[] | null;
      sentiment: string | null;
      createdAt: Date;
      rawAnswer: string | null;
    }[] = [];

    if (brandPromptIds.length > 0) {
      const runs = await db
        .select({
          run: promptRuns,
          analysis: answerAnalyses,
          prompt: prompts,
        })
        .from(promptRuns)
        .leftJoin(answerAnalyses, eq(answerAnalyses.promptRunId, promptRuns.id))
        .leftJoin(prompts, eq(prompts.id, promptRuns.promptId))
        .where(
          and(
            inArray(promptRuns.promptId, brandPromptIds),
            eq(promptRuns.status, "completed")
          )
        )
        .orderBy(desc(promptRuns.createdAt))
        .limit(20);

      recentRuns = runs.map((r) => ({
        runId: r.run.id,
        promptText: r.prompt?.text ?? "",
        model: r.run.model,
        providerKey: null,
        executionCountry: r.run.executionCountry,
        brandMentioned: r.analysis?.brandMentioned ?? false,
        brandRank: r.analysis?.brandRank ?? null,
        brandRecommended: r.analysis?.brandRecommended ?? false,
        competitorsMentionedJson: r.analysis?.competitorsMentionedJson ?? null,
        sourceDomainsJson: r.analysis?.sourceDomainsJson ?? null,
        sentiment: r.analysis?.sentiment ?? null,
        createdAt: r.run.createdAt,
        rawAnswer: r.run.rawAnswer,
      }));
    }

    // ── Compute AIO stats ─────────────────────────────────────────────────────
    const aioTotal = aioStats.length;
    const aioPresenceRate =
      aioTotal > 0
        ? aioStats.filter((s) => s.hasAiOverview).length / aioTotal
        : null;
    const aioBrandRate =
      aioTotal > 0
        ? aioStats.filter((s) => s.brandInAiOverview).length / aioTotal
        : null;

    const scoreBreakdown =
      kpis.mentionRate != null && kpis.recommendationRate != null
        ? getScoreBreakdown(
            kpis.mentionRate,
            kpis.recommendationRate,
            kpis.avgRank,
            kpis.sentimentScore ?? 0.4
          )
        : null;

    const totalActiveCompetitors = await db.select({ c: count() }).from(competitors)
      .where(and(eq(competitors.brandId, brandId), eq(competitors.active, true)));

    return NextResponse.json({
      kpis,
      scoreBreakdown,
      competitorCount: totalActiveCompetitors[0]?.c ?? 0,
      competitors: competitorLeaderboard.slice(0, 8),
      snapshots: snapshots.map((s) => ({
        date: s.date,
        score: s.aiVisibilityScore,
        mentionRate: s.mentionRate,
        shareOfVoice: s.shareOfVoice,
        recRate: s.recommendationRate,
      })),
      events,
      aio: { total: aioTotal, presenceRate: aioPresenceRate, brandRate: aioBrandRate },
      openGapCount: openGaps[0]?.c ?? 0,
      // ── Extended fields ──────────────────────────────────────────────────
      competitorSnapshotSeries,
      topSources,
      topPrompts,
      recentRuns,
    });
  } catch (err) {
    if (err instanceof AuthError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[analytics/overview]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
