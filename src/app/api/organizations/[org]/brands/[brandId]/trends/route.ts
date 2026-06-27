import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  visibilitySnapshots, trendEvents, competitorSnapshots, competitors,
  modelSnapshots, locationSnapshots,
} from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, gte, desc, lte } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const url = new URL(req.url);
    const days = parseInt(url.searchParams.get("days") ?? "30", 10);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [brandSnaps, events, compSnaps, allCompetitors, modelSnaps, locSnaps] = await Promise.all([
      db.select().from(visibilitySnapshots)
        .where(and(eq(visibilitySnapshots.brandId, brandId), gte(visibilitySnapshots.date, since)))
        .orderBy(visibilitySnapshots.date)
        .limit(days + 5),
      db.select().from(trendEvents)
        .where(and(eq(trendEvents.brandId, brandId), gte(trendEvents.date, since)))
        .orderBy(desc(trendEvents.date))
        .limit(50),
      db.select().from(competitorSnapshots)
        .where(and(eq(competitorSnapshots.brandId, brandId), gte(competitorSnapshots.date, since)))
        .orderBy(competitorSnapshots.date),
      db.select().from(competitors)
        .where(and(eq(competitors.brandId, brandId), eq(competitors.active, true))),
      db.select().from(modelSnapshots)
        .where(and(eq(modelSnapshots.brandId, brandId), gte(modelSnapshots.date, since)))
        .orderBy(modelSnapshots.date),
      db.select().from(locationSnapshots)
        .where(and(eq(locationSnapshots.brandId, brandId), gte(locationSnapshots.date, since)))
        .orderBy(locationSnapshots.date),
    ]);

    // Delta: latest vs oldest
    const latest = brandSnaps[brandSnaps.length - 1];
    const oldest = brandSnaps[0];
    const deltas = latest && oldest && latest.id !== oldest.id ? {
      mentionRate: (latest.mentionRate ?? 0) - (oldest.mentionRate ?? 0),
      recommendationRate: (latest.recommendationRate ?? 0) - (oldest.recommendationRate ?? 0),
      shareOfVoice: (latest.shareOfVoice ?? 0) - (oldest.shareOfVoice ?? 0),
      aiVisibilityScore: (latest.aiVisibilityScore ?? 0) - (oldest.aiVisibilityScore ?? 0),
    } : null;

    // Per-competitor trend data
    const competitorTrends = allCompetitors.map(comp => {
      const snaps = compSnaps.filter(s => s.competitorId === comp.id);
      return {
        id: comp.id,
        name: comp.name,
        points: snaps.map(s => ({ date: s.date, mentionRate: s.mentionRate, sov: s.shareOfVoice })),
      };
    });

    // Per-model breakdown (latest snapshot per model)
    const latestModelSnaps = Object.values(
      modelSnaps.reduce<Record<string, typeof modelSnaps[0]>>((acc, s) => {
        if (!acc[s.providerKey] || new Date(s.date) > new Date(acc[s.providerKey].date)) {
          acc[s.providerKey] = s;
        }
        return acc;
      }, {})
    );

    // Per-location breakdown (latest per country)
    const latestLocSnaps = Object.values(
      locSnaps.reduce<Record<string, typeof locSnaps[0]>>((acc, s) => {
        if (!acc[s.countryCode] || new Date(s.date) > new Date(acc[s.countryCode].date)) {
          acc[s.countryCode] = s;
        }
        return acc;
      }, {})
    );

    return NextResponse.json({
      snapshots: brandSnaps,
      events,
      deltas,
      days,
      competitorTrends,
      modelBreakdown: latestModelSnaps,
      locationBreakdown: latestLocSnaps,
    });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    console.error("[trends]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
