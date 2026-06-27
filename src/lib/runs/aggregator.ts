import type { DeepAnalysis } from "./analysis";

export interface ModelAggregate {
  providerKey: string;
  modelId: string;
  modelName: string;
  samplesRun: number;
  mentionRate: number;
  recommendationRate: number;
  avgRank: number | null;
  medianRank: number | null;
  bestRank: number | null;
  worstRank: number | null;
  rankVariance: number | null;
  stabilityScore: number;          // 0–1 (1 = perfectly consistent across samples)
  confidenceScore: number;
  sentimentDist: Record<string, number>;
  competitorMentionCounts: Record<string, number>;
  topSources: string[];
}

export interface BatchAggregate {
  totalRuns: number;
  completedRuns: number;
  overallMentionRate: number;
  overallRecommendationRate: number;
  overallAvgRank: number | null;
  shareOfAiVoice: number;          // brand mentions / all brand+competitor mentions
  byModel: ModelAggregate[];
  bestModel: string | null;
  worstModel: string | null;
  mostStableModel: string | null;
  dominantCompetitors: { name: string; mentionCount: number; winCount: number }[];
  crossModelConsistency: number;   // 0–1 (1 = all models agree)
  promptResults: PromptSummary[];
}

export interface PromptSummary {
  promptId: string;
  promptText: string;
  mentionRate: number;
  recommendationRate: number;
  avgRank: number | null;
  bestModelForBrand: string | null;
  worstModelForBrand: string | null;
  stability: number;
  modelsAgreed: boolean;
}

export interface SampleGroup {
  promptId: string;
  promptText: string;
  providerKey: string;
  modelId: string;
  modelName: string;
  sampleIndex: number;
  analysis: DeepAnalysis;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function variance(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const sq = values.map((v) => (v - mean) ** 2);
  return sq.reduce((s, v) => s + v, 0) / values.length;
}

function stabilityScore(analyses: DeepAnalysis[]): number {
  if (analyses.length < 2) return 1;
  const mentionValues = analyses.map((a): number => (a.brand_mentioned ? 1 : 0));
  const mentions = mentionValues.reduce((s, v) => s + v, 0);
  const mentionConsistency = 1 - Math.abs(mentions / analyses.length - 0.5) * 2;

  const sentiments = analyses.map((a) => a.sentiment);
  const uniqueSentiments = new Set(sentiments).size;
  const sentimentConsistency = 1 - (uniqueSentiments - 1) / 3;

  return Math.max(0, (mentionConsistency + sentimentConsistency) / 2);
}

export function computeModelAggregate(
  samples: SampleGroup[],
  providerKey: string,
  modelId: string,
  modelName: string
): ModelAggregate {
  const analyses = samples.map((s) => s.analysis);
  const n = analyses.length;

  const mentioned = analyses.filter((a) => a.brand_mentioned);
  const recommended = analyses.filter((a) => a.brand_recommended);
  const ranks = analyses.filter((a) => a.brand_rank != null).map((a) => a.brand_rank!);

  const sentimentDist: Record<string, number> = {};
  for (const a of analyses) {
    sentimentDist[a.sentiment] = (sentimentDist[a.sentiment] ?? 0) + 1;
  }

  const competitorMentionCounts: Record<string, number> = {};
  for (const a of analyses) {
    for (const c of a.competitors_mentioned) {
      competitorMentionCounts[c] = (competitorMentionCounts[c] ?? 0) + 1;
    }
  }

  const allSources = analyses.flatMap((a) => a.source_domains);
  const sourceCounts: Record<string, number> = {};
  for (const s of allSources) sourceCounts[s] = (sourceCounts[s] ?? 0) + 1;
  const topSources = Object.entries(sourceCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([s]) => s);

  const avgConfidence = analyses.reduce((s, a) => s + a.confidence_score, 0) / n;

  return {
    providerKey,
    modelId,
    modelName,
    samplesRun: n,
    mentionRate: mentioned.length / n,
    recommendationRate: recommended.length / n,
    avgRank: ranks.length ? ranks.reduce((s, v) => s + v, 0) / ranks.length : null,
    medianRank: median(ranks),
    bestRank: ranks.length ? Math.min(...ranks) : null,
    worstRank: ranks.length ? Math.max(...ranks) : null,
    rankVariance: variance(ranks),
    stabilityScore: stabilityScore(analyses),
    confidenceScore: avgConfidence,
    sentimentDist,
    competitorMentionCounts,
    topSources,
  };
}

export function computeBatchAggregate(
  allSamples: SampleGroup[],
  modelMeta: { providerKey: string; modelId: string; name: string }[]
): BatchAggregate {
  const totalRuns = allSamples.length;
  const allAnalyses = allSamples.map((s) => s.analysis);

  const mentioned = allAnalyses.filter((a) => a.brand_mentioned);
  const recommended = allAnalyses.filter((a) => a.brand_recommended);
  const ranks = allAnalyses.filter((a) => a.brand_rank != null).map((a) => a.brand_rank!);

  // Share of AI Voice
  const allBrandNames = [
    ...new Set(allAnalyses.flatMap((a) => a.mentioned_brands))
  ];
  const totalBrandMentions = allAnalyses.flatMap((a) => a.mentioned_brands).length;
  const ourMentions = allAnalyses.filter((a) => a.brand_mentioned).length;
  const shareOfAiVoice = totalBrandMentions > 0 ? ourMentions / totalBrandMentions : 0;

  // Per model aggregates
  const byModel: ModelAggregate[] = modelMeta.map((m) => {
    const modelSamples = allSamples.filter((s) => s.providerKey === m.providerKey);
    return computeModelAggregate(modelSamples, m.providerKey, m.modelId, m.name);
  });

  const sortedByMention = [...byModel].sort((a, b) => b.mentionRate - a.mentionRate);
  const bestModel = sortedByMention[0]?.modelName ?? null;
  const worstModel = sortedByMention[sortedByMention.length - 1]?.modelName ?? null;
  const mostStableModel =
    [...byModel].sort((a, b) => b.stabilityScore - a.stabilityScore)[0]?.modelName ?? null;

  // Competitor dominance
  const competitorCounts: Record<string, { mentions: number; wins: number }> = {};
  for (const a of allAnalyses) {
    for (const c of a.competitors_mentioned) {
      if (!competitorCounts[c]) competitorCounts[c] = { mentions: 0, wins: 0 };
      competitorCounts[c].mentions++;
    }
    // "win" = competitor rank 1 and brand not rank 1
    for (const [comp, rank] of Object.entries(a.competitor_ranks)) {
      if (rank === 1 && a.brand_rank !== 1) {
        if (!competitorCounts[comp]) competitorCounts[comp] = { mentions: 0, wins: 0 };
        competitorCounts[comp].wins++;
      }
    }
  }
  const dominantCompetitors = Object.entries(competitorCounts)
    .sort((a, b) => b[1].wins - a[1].wins || b[1].mentions - a[1].mentions)
    .slice(0, 5)
    .map(([name, v]) => ({ name, mentionCount: v.mentions, winCount: v.wins }));

  // Cross-model consistency (do all models agree on mention?)
  const promptIds = [...new Set(allSamples.map((s) => s.promptId))];
  let consistentPrompts = 0;
  const promptResults: PromptSummary[] = promptIds.map((pid) => {
    const promptSamples = allSamples.filter((s) => s.promptId === pid);
    const promptText = promptSamples[0]?.promptText ?? "";
    const pAnalyses = promptSamples.map((s) => s.analysis);
    const pMentioned = pAnalyses.filter((a) => a.brand_mentioned);
    const pRecommended = pAnalyses.filter((a) => a.brand_recommended);
    const pRanks = pAnalyses.filter((a) => a.brand_rank != null).map((a) => a.brand_rank!);

    // Check if all models agree (all mention or all don't mention)
    const modelMentionRates = byModel.map((m) => {
      const ms = promptSamples.filter((s) => s.providerKey === m.providerKey);
      return ms.length > 0 ? ms.filter((s) => s.analysis.brand_mentioned).length / ms.length : 0;
    });
    const allAgree = modelMentionRates.every((r) => r >= 0.5) ||
      modelMentionRates.every((r) => r < 0.5);
    if (allAgree) consistentPrompts++;

    const bestModelForPrompt = byModel
      .map((m) => {
        const ms = promptSamples.filter((s) => s.providerKey === m.providerKey);
        return { name: m.modelName, rate: ms.filter((s) => s.analysis.brand_mentioned).length / Math.max(ms.length, 1) };
      })
      .sort((a, b) => b.rate - a.rate)[0]?.name ?? null;

    const worstModelForPrompt = byModel
      .map((m) => {
        const ms = promptSamples.filter((s) => s.providerKey === m.providerKey);
        return { name: m.modelName, rate: ms.filter((s) => s.analysis.brand_mentioned).length / Math.max(ms.length, 1) };
      })
      .sort((a, b) => a.rate - b.rate)[0]?.name ?? null;

    return {
      promptId: pid,
      promptText,
      mentionRate: pMentioned.length / pAnalyses.length,
      recommendationRate: pRecommended.length / pAnalyses.length,
      avgRank: pRanks.length ? pRanks.reduce((s, v) => s + v, 0) / pRanks.length : null,
      bestModelForBrand: bestModelForPrompt,
      worstModelForBrand: worstModelForPrompt,
      stability: stabilityScore(pAnalyses),
      modelsAgreed: allAgree,
    };
  });

  const crossModelConsistency = promptIds.length > 0 ? consistentPrompts / promptIds.length : 1;

  return {
    totalRuns,
    completedRuns: totalRuns,
    overallMentionRate: mentioned.length / totalRuns,
    overallRecommendationRate: recommended.length / totalRuns,
    overallAvgRank: ranks.length ? ranks.reduce((s, v) => s + v, 0) / ranks.length : null,
    shareOfAiVoice,
    byModel,
    bestModel,
    worstModel,
    mostStableModel,
    dominantCompetitors,
    crossModelConsistency,
    promptResults,
  };
}
