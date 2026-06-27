import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { promptModelAggregates, evaluationBatches, modelSnapshots, prompts } from "@/lib/db/schema";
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

    // Latest batch for prompt×model matrix
    const [latestBatch] = await db.select().from(evaluationBatches)
      .where(and(eq(evaluationBatches.brandId, brandId), eq(evaluationBatches.status, "completed")))
      .orderBy(desc(evaluationBatches.completedAt))
      .limit(1);

    const [aggregates, modelSnaps, brandPrompts] = await Promise.all([
      latestBatch
        ? db.select().from(promptModelAggregates).where(eq(promptModelAggregates.batchId, latestBatch.id))
        : Promise.resolve([]),
      db.select().from(modelSnapshots)
        .where(and(eq(modelSnapshots.brandId, brandId), gte(modelSnapshots.date, since)))
        .orderBy(desc(modelSnapshots.date)),
      db.select({ id: prompts.id, text: prompts.text, intentType: prompts.intentType })
        .from(prompts).where(eq(prompts.brandId, brandId)),
    ]);

    // Per-model summary from latest batch
    const byModel: Record<string, {
      modelId: string; providerKey: string; promptCount: number;
      avgMentionRate: number; avgRecRate: number; avgRank: number | null;
      avgStability: number; avgConfidence: number; samplesRun: number;
    }> = {};

    for (const agg of aggregates) {
      if (!byModel[agg.providerKey]) {
        byModel[agg.providerKey] = {
          modelId: agg.modelId, providerKey: agg.providerKey, promptCount: 0,
          avgMentionRate: 0, avgRecRate: 0, avgRank: null, avgStability: 0, avgConfidence: 0, samplesRun: 0,
        };
      }
      const m = byModel[agg.providerKey];
      m.promptCount++;
      m.samplesRun += agg.samplesRun ?? 0;
      m.avgMentionRate += agg.mentionRate ?? 0;
      m.avgRecRate += agg.recommendationRate ?? 0;
      m.avgStability += agg.stabilityScore ?? 0;
      m.avgConfidence += agg.confidenceScore ?? 0;
      if (agg.avgRank != null) m.avgRank = (m.avgRank ?? 0) + agg.avgRank;
    }

    for (const key of Object.keys(byModel)) {
      const m = byModel[key];
      if (m.promptCount > 0) {
        m.avgMentionRate /= m.promptCount;
        m.avgRecRate /= m.promptCount;
        m.avgStability /= m.promptCount;
        m.avgConfidence /= m.promptCount;
        if (m.avgRank != null) m.avgRank /= m.promptCount;
      }
    }

    // Prompt × model matrix from latest batch
    const promptMap = new Map(brandPrompts.map(p => [p.id, p]));
    const modelKeys = [...new Set(aggregates.map(a => a.providerKey))];
    const promptIds = [...new Set(aggregates.map(a => a.promptId))];

    const matrix: Record<string, Record<string, { mentionRate: number; recRate: number; avgRank: number | null }>> = {};
    for (const agg of aggregates) {
      if (!matrix[agg.promptId]) matrix[agg.promptId] = {};
      matrix[agg.promptId][agg.providerKey] = {
        mentionRate: agg.mentionRate ?? 0,
        recRate: agg.recommendationRate ?? 0,
        avgRank: agg.avgRank,
      };
    }

    // Model trend data from model_snapshots
    const trendByModel: Record<string, { date: string; mentionRate: number; recommendationRate: number }[]> = {};
    for (const snap of modelSnaps) {
      if (!trendByModel[snap.providerKey]) trendByModel[snap.providerKey] = [];
      trendByModel[snap.providerKey].push({
        date: typeof snap.date === "string" ? snap.date : snap.date.toISOString(),
        mentionRate: snap.mentionRate ?? 0,
        recommendationRate: snap.recommendationRate ?? 0,
      });
    }
    for (const key of Object.keys(trendByModel)) {
      trendByModel[key].sort((a, b) => a.date.localeCompare(b.date));
    }

    return NextResponse.json({
      byModel,
      batchId: latestBatch?.id ?? null,
      matrixPrompts: promptIds.map(id => ({ id, text: promptMap.get(id)?.text ?? id.slice(0, 12), intentType: promptMap.get(id)?.intentType })),
      matrixModels: modelKeys,
      matrix,
      trendByModel,
    });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    console.error("[models]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
