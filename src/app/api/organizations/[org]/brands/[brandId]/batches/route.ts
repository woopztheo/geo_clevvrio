import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { evaluationBatches, promptModelAggregates } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, desc } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const batches = await db.select().from(evaluationBatches)
      .where(eq(evaluationBatches.brandId, brandId))
      .orderBy(desc(evaluationBatches.createdAt))
      .limit(10);

    const latest = batches.find(b => b.status !== "running");
    let latestAggregates: typeof promptModelAggregates.$inferSelect[] = [];

    if (latest) {
      latestAggregates = await db.select().from(promptModelAggregates)
        .where(eq(promptModelAggregates.batchId, latest.id));
    }

    return NextResponse.json({
      data: batches,
      latest: latest ?? null,
      aggregates: latestAggregates,
    });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
