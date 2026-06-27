import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, desc } from "drizzle-orm";
import { gapRecords, sourceEntities } from "@/lib/db/schema";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(req: NextRequest, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId, "viewer");

    const url = new URL(req.url);
    const statusFilter = url.searchParams.get("status") ?? "open";

    const gaps = await db.select().from(gapRecords)
      .where(statusFilter === "all"
        ? eq(gapRecords.brandId, brandId)
        : and(eq(gapRecords.brandId, brandId), eq(gapRecords.status, statusFilter as "open" | "closed" | "ignored")))
      .orderBy(desc(gapRecords.opportunityScore))
      .limit(100);

    // Enrich with source entity info
    const domains = [...new Set(gaps.map(g => g.domain).filter(Boolean) as string[])];
    const sourceInfo = domains.length > 0
      ? await db.select().from(sourceEntities)
          .where(eq(sourceEntities.brandId, brandId))
      : [];

    const sourceMap = new Map(sourceInfo.map(s => [s.domain, s]));

    const enriched = gaps.map(g => ({
      ...g,
      sourceType: g.domain ? sourceMap.get(g.domain)?.sourceType ?? "unknown" : "unknown",
      totalAppearances: g.domain ? sourceMap.get(g.domain)?.appearanceCount ?? 0 : 0,
    }));

    const byType: Record<string, number> = {};
    const bySourceType: Record<string, number> = {};
    for (const g of enriched) {
      byType[g.gapType] = (byType[g.gapType] ?? 0) + 1;
      bySourceType[g.sourceType] = (bySourceType[g.sourceType] ?? 0) + 1;
    }

    return NextResponse.json({ data: enriched, byType, bySourceType });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    console.error("[gaps]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId, "member");
    const { gapId, status } = await req.json();
    if (!gapId || !["open", "closed", "ignored", "in_progress", "resolved"].includes(status)) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    await db.update(gapRecords)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(gapRecords.id, gapId), eq(gapRecords.brandId, brandId)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: (err as AuthError).message } }, { status: (err as AuthError).status });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
