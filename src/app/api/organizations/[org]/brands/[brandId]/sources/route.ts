import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sourceEntities, sourceAppearances, prompts, promptRuns, sourceScores } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, desc, gte, sql } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const url = new URL(req.url);
    const days = parseInt(url.searchParams.get("days") ?? "90");
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Source entities + scores for this brand
    const [sources, scores] = await Promise.all([
      db.select().from(sourceEntities)
        .where(eq(sourceEntities.brandId, brandId))
        .orderBy(desc(sourceEntities.appearanceCount))
        .limit(200),
      db.select().from(sourceScores)
        .where(eq(sourceScores.brandId, brandId)),
    ]);
    const scoreMap = new Map(scores.map(s => [s.domain, s]));

    // Recent appearances (for which prompts this domain appeared)
    const recentAppearances = await db.select({
      domain: sourceAppearances.domain,
      promptRunId: sourceAppearances.promptRunId,
      promptId: promptRuns.promptId,
      sourceType: sourceAppearances.sourceType,
      position: sourceAppearances.position,
    }).from(sourceAppearances)
      .innerJoin(promptRuns, eq(sourceAppearances.promptRunId, promptRuns.id))
      .innerJoin(prompts, eq(promptRuns.promptId, prompts.id))
      .where(and(eq(prompts.brandId, brandId), gte(sourceAppearances.createdAt, since)))
      .limit(2000);

    // Per-domain: prompt count, recent appearance count
    const domainPrompts: Record<string, Set<string>> = {};
    const recentDomainCounts: Record<string, number> = {};
    for (const a of recentAppearances) {
      if (!domainPrompts[a.domain]) domainPrompts[a.domain] = new Set();
      domainPrompts[a.domain].add(a.promptId);
      recentDomainCounts[a.domain] = (recentDomainCounts[a.domain] ?? 0) + 1;
    }

    // Type distribution
    const byType: Record<string, number> = {};
    for (const s of sources) {
      byType[s.sourceType] = (byType[s.sourceType] ?? 0) + 1;
    }

    const enriched = sources.map(s => {
      const score = scoreMap.get(s.domain);
      return {
        ...s,
        promptCount: domainPrompts[s.domain]?.size ?? 0,
        recentAppearances: recentDomainCounts[s.domain] ?? 0,
        brandRatio: s.appearanceCount > 0 ? s.brandAppearanceCount / s.appearanceCount : 0,
        competitorRatio: s.appearanceCount > 0 ? s.competitorAppearanceCount / s.appearanceCount : 0,
        influenceScore: score?.influenceScore ?? null,
        authorityScore: score?.authorityScore ?? null,
        riskScore: score?.riskScore ?? null,
        gapScore: score?.gapScore ?? null,
        strengthScore: score?.strengthScore ?? null,
        sentimentTowardBrand: score?.sentimentTowardBrand ?? null,
      };
    });

    return NextResponse.json({ data: enriched, byType });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    console.error("[sources]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
