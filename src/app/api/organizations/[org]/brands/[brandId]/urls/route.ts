import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sourceAppearances, prompts, promptRuns } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, sql } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ org: string; brandId: string }> }
) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId, "viewer");

    // Aggregate URL appearances from source_appearances
    const rows = await db.select({
      url: sourceAppearances.url,
      domain: sourceAppearances.domain,
      title: sourceAppearances.title,
      sourceType: sourceAppearances.sourceType,
      appearances: sql<number>`COUNT(*)::int`,
      brandAppearances: sql<number>`SUM(CASE WHEN ${sourceAppearances.forBrand} THEN 1 ELSE 0 END)::int`,
      competitorAppearances: sql<number>`SUM(CASE WHEN ${sourceAppearances.competitorName} IS NOT NULL THEN 1 ELSE 0 END)::int`,
    })
      .from(sourceAppearances)
      .where(and(
        eq(sourceAppearances.brandId, brandId),
        sql`${sourceAppearances.url} IS NOT NULL`,
      ))
      .groupBy(sourceAppearances.url, sourceAppearances.domain, sourceAppearances.title, sourceAppearances.sourceType)
      .orderBy(sql`COUNT(*) DESC`)
      .limit(100);

    // Source type distribution
    const byType: Record<string, number> = {};
    const byDomain: Record<string, number> = {};
    for (const r of rows) {
      const type = r.sourceType ?? "unknown";
      byType[type] = (byType[type] ?? 0) + 1;
      if (r.domain) byDomain[r.domain] = (byDomain[r.domain] ?? 0) + r.appearances;
    }

    return NextResponse.json({ data: rows, byType, byDomain });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
