import { db } from "@/lib/db";
import { promptSnapshots, promptModelAggregates, prompts, evaluationBatches } from "@/lib/db/schema";
import { eq, and, gte, lte, desc, inArray } from "drizzle-orm";
import { AnalyticsFilter, defaultDateRange } from "./filters";

export interface PromptPerformanceRow {
  id: string;
  text: string;
  intentType: string | null;
  languageCode: string;
  mentionRate: number;
  recommendationRate: number;
  avgRank: number | null;
  bestRank: number | null;
  worstRank: number | null;
  stabilityScore: number;
  samplesRun: number;
  sov: number;
  topCompetitor: string | null;
  mentionRateDelta: number | null;
  trend: "up" | "down" | "flat";
}

export async function getPromptPerformance(filter: AnalyticsFilter): Promise<PromptPerformanceRow[]> {
  const brandPrompts = await db.select().from(prompts)
    .where(and(eq(prompts.brandId, filter.brandId), eq(prompts.active, true)));

  if (brandPrompts.length === 0) return [];

  // Get latest two batches to compute delta
  const latestBatches = await db.select().from(evaluationBatches)
    .where(and(eq(evaluationBatches.brandId, filter.brandId), eq(evaluationBatches.status, "completed")))
    .orderBy(desc(evaluationBatches.completedAt))
    .limit(2);

  const promptIds = brandPrompts.map(p => p.id);
  const latestBatchId = latestBatches[0]?.id;
  const prevBatchId = latestBatches[1]?.id;

  const [currentSnaps, prevSnaps] = await Promise.all([
    latestBatchId
      ? db.select().from(promptSnapshots).where(and(
          inArray(promptSnapshots.promptId, promptIds),
          eq(promptSnapshots.batchId, latestBatchId),
        ))
      : Promise.resolve([]),
    prevBatchId
      ? db.select().from(promptSnapshots).where(and(
          inArray(promptSnapshots.promptId, promptIds),
          eq(promptSnapshots.batchId, prevBatchId),
        ))
      : Promise.resolve([]),
  ]);

  return brandPrompts.map(p => {
    const cur = currentSnaps.find(s => s.promptId === p.id);
    const prev = prevSnaps.find(s => s.promptId === p.id);
    const mentionRate = cur?.mentionRate ?? 0;
    const prevMentionRate = prev?.mentionRate ?? null;
    const delta = prevMentionRate != null ? mentionRate - prevMentionRate : null;

    return {
      id: p.id,
      text: p.text,
      intentType: p.intentType,
      languageCode: p.languageCode,
      mentionRate,
      recommendationRate: cur?.recommendationRate ?? 0,
      avgRank: cur?.avgRank ?? null,
      bestRank: cur?.bestRank ?? null,
      worstRank: cur?.worstRank ?? null,
      stabilityScore: cur?.stabilityScore ?? 0,
      samplesRun: cur?.samplesRun ?? 0,
      sov: cur?.sov ?? 0,
      topCompetitor: cur?.topCompetitor ?? null,
      mentionRateDelta: delta,
      trend: (delta == null ? "flat" : delta > 0.02 ? "up" : delta < -0.02 ? "down" : "flat") as "flat" | "up" | "down",
    };
  }).sort((a, b) => b.mentionRate - a.mentionRate);
}

export async function getPromptModelMatrix(filter: AnalyticsFilter): Promise<{
  prompts: { id: string; text: string }[];
  models: string[];
  matrix: Record<string, Record<string, { mentionRate: number; recRate: number; avgRank: number | null }>>;
}> {
  const latestBatch = await db.select().from(evaluationBatches)
    .where(and(eq(evaluationBatches.brandId, filter.brandId), eq(evaluationBatches.status, "completed")))
    .orderBy(desc(evaluationBatches.completedAt))
    .limit(1);

  if (!latestBatch[0]) return { prompts: [], models: [], matrix: {} };

  const aggregates = await db.select().from(promptModelAggregates)
    .where(eq(promptModelAggregates.batchId, latestBatch[0].id));

  const promptMap = new Map<string, string>();
  const brandPrompts = await db.select({ id: prompts.id, text: prompts.text }).from(prompts)
    .where(eq(prompts.brandId, filter.brandId));
  brandPrompts.forEach(p => promptMap.set(p.id, p.text));

  const modelKeys = [...new Set(aggregates.map(a => a.providerKey))];
  const promptIds = [...new Set(aggregates.map(a => a.promptId))];

  const matrix: Record<string, Record<string, any>> = {};
  for (const agg of aggregates) {
    if (!matrix[agg.promptId]) matrix[agg.promptId] = {};
    matrix[agg.promptId][agg.providerKey] = {
      mentionRate: agg.mentionRate ?? 0,
      recRate: agg.recommendationRate ?? 0,
      avgRank: agg.avgRank,
    };
  }

  return {
    prompts: promptIds.map(id => ({ id, text: promptMap.get(id) ?? id.slice(0, 8) })),
    models: modelKeys,
    matrix,
  };
}
