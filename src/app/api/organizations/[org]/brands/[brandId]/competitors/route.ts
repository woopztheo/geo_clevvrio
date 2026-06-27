import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { competitors, visibilitySnapshots, competitorCandidates } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, desc } from "drizzle-orm";
import { getCompetitorLeaderboard, getShareOfVoice } from "@/lib/analytics/competitors";
import { getBrandKpis } from "@/lib/analytics/brand";

const addCompetitorSchema = z.object({
  name: z.string().min(1).max(255),
  websiteUrl: z.string().url().optional().or(z.literal("")),
  description: z.string().optional(),
  category: z.string().optional(),
});

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(req: NextRequest, { params }: RouteContext) {
  const { org, brandId } = await params;
  try {
    const { brand } = await requireBrandAccess(org, brandId, "viewer");
    const url = new URL(req.url);
    const days = parseInt(url.searchParams.get("days") ?? "30");
    const dateTo = new Date();
    const dateFrom = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const filter = { brandId, dateFrom, dateTo };

    const [leaderboard, sovData, brandKpis, pendingCandidates] = await Promise.all([
      getCompetitorLeaderboard(filter),
      getShareOfVoice(filter),
      getBrandKpis(filter),
      db.select().from(competitorCandidates)
        .where(and(eq(competitorCandidates.brandId, brandId), eq(competitorCandidates.status, "pending")))
        .orderBy(desc(competitorCandidates.appearanceCount))
        .limit(20),
    ]);

    // Latest brand snapshot for the leaderboard header
    const [latestSnap] = await db.select().from(visibilitySnapshots)
      .where(eq(visibilitySnapshots.brandId, brandId))
      .orderBy(desc(visibilitySnapshots.date))
      .limit(1);

    const brandEntry = latestSnap ? {
      name: brand.name,
      mentionRate: latestSnap.mentionRate ?? 0,
      shareOfVoice: latestSnap.shareOfVoice ?? 0,
      avgRank: latestSnap.averageRank ?? null,
      mentionRateDelta: brandKpis.mentionRateDelta,
      sovDelta: brandKpis.sovDelta,
    } : null;

    return NextResponse.json({
      stats: leaderboard,
      brand: brandEntry,
      sov: sovData,
      candidates: pendingCandidates,
    });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: { message: e.message } }, { status: e.status });
    console.error("[competitors GET]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: RouteContext) {
  const { org, brandId } = await params;
  try {
    const { brand } = await requireBrandAccess(org, brandId, "member");
    const body = await req.json();
    const parsed = addCompetitorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Validation error" }, { status: 400 });
    }
    const { name, websiteUrl, description, category } = parsed.data;
    const [row] = await db.insert(competitors).values({
      brandId: brand.id,
      name,
      websiteUrl: websiteUrl || undefined,
      description: description || undefined,
      category: category || undefined,
    }).returning();
    return NextResponse.json({ data: row }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: { message: e.message } }, { status: e.status });
    console.error("[competitors POST]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
