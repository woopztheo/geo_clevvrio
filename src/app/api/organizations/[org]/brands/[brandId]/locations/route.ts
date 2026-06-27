import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { locationSnapshots, googleAiScans } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, gte, desc } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const url = new URL(req.url);
    const days = parseInt(url.searchParams.get("days") ?? "30");
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [locSnaps, aioScans] = await Promise.all([
      db.select().from(locationSnapshots)
        .where(and(eq(locationSnapshots.brandId, brandId), gte(locationSnapshots.date, since)))
        .orderBy(desc(locationSnapshots.date)),
      db.select().from(googleAiScans)
        .where(and(eq(googleAiScans.brandId, brandId), gte(googleAiScans.scannedAt, since)))
        .orderBy(desc(googleAiScans.scannedAt))
        .limit(200),
    ]);

    // Latest snapshot per country
    const latestByCountry = Object.values(
      locSnaps.reduce<Record<string, typeof locSnaps[0]>>((acc, s) => {
        if (!acc[s.countryCode] || new Date(s.date) > new Date(acc[s.countryCode].date)) {
          acc[s.countryCode] = s;
        }
        return acc;
      }, {})
    );

    // AIO stats per country
    const aioByCountry: Record<string, { scans: number; aioRate: number; brandAioRate: number }> = {};
    for (const scan of aioScans) {
      const cc = scan.countryCode ?? "us";
      if (!aioByCountry[cc]) aioByCountry[cc] = { scans: 0, aioRate: 0, brandAioRate: 0 };
      aioByCountry[cc].scans++;
      if (scan.hasAiOverview) aioByCountry[cc].aioRate++;
      if (scan.brandInAiOverview) aioByCountry[cc].brandAioRate++;
    }
    for (const cc of Object.keys(aioByCountry)) {
      const d = aioByCountry[cc];
      if (d.scans > 0) {
        d.aioRate /= d.scans;
        d.brandAioRate /= d.scans;
      }
    }

    const byCountry = latestByCountry.map(s => ({
      countryCode: s.countryCode,
      mentionRate: s.mentionRate,
      recommendationRate: s.recommendationRate,
      avgRank: s.avgRank,
      shareOfVoice: s.sov,
      samplesRun: s.samplesRun,
      aioPresenceRate: s.aioPresenceRate,
      aioMentionRate: s.aioMentionRate,
      aioScans: aioByCountry[s.countryCode]?.scans ?? 0,
    })).sort((a, b) => (b.mentionRate ?? 0) - (a.mentionRate ?? 0));

    return NextResponse.json({ byCountry, aioByCountry });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    console.error("[locations]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
