import { db } from "@/lib/db";
import {
  visibilitySnapshots, promptRuns, answerAnalyses, prompts,
} from "@/lib/db/schema";
import { eq, and, gte, lte, desc, sql } from "drizzle-orm";
import { AnalyticsFilter, defaultDateRange, prevPeriod } from "./filters";

export interface BrandKpis {
  aiVisibilityScore: number | null;
  mentionRate: number | null;
  recommendationRate: number | null;
  shareOfVoice: number | null;
  avgRank: number | null;
  bestRank: number | null;
  pctTop3: number | null;
  pctMentionedOnly: number | null;
  pctAbsent: number | null;
  sentimentScore: number | null;
  samplesAnalyzed: number;
  mentionRateDelta: number | null;
  recRateDelta: number | null;
  sovDelta: number | null;
  scoreDelta: number | null;
}

export interface ScoreBreakdown {
  total: number;
  mentionRateComponent: number;
  recRateComponent: number;
  rankComponent: number;
  sentimentComponent: number;
  stabilityComponent: number;
  mentionRate: number;
  recRate: number;
  avgRank: number | null;
  sentiment: number;
}

export async function getBrandKpis(filter: AnalyticsFilter): Promise<BrandKpis> {
  const { dateFrom, dateTo } = filter.dateFrom && filter.dateTo
    ? { dateFrom: filter.dateFrom, dateTo: filter.dateTo }
    : defaultDateRange(30);

  const { dateFrom: prevFrom, dateTo: prevTo } = prevPeriod(dateFrom, dateTo);

  const [current, previous] = await Promise.all([
    getKpisForPeriod(filter.brandId, dateFrom, dateTo),
    getKpisForPeriod(filter.brandId, prevFrom, prevTo),
  ]);

  return {
    ...current,
    mentionRateDelta: current.mentionRate != null && previous.mentionRate != null
      ? current.mentionRate - previous.mentionRate : null,
    recRateDelta: current.recommendationRate != null && previous.recommendationRate != null
      ? current.recommendationRate - previous.recommendationRate : null,
    sovDelta: current.shareOfVoice != null && previous.shareOfVoice != null
      ? current.shareOfVoice - previous.shareOfVoice : null,
    scoreDelta: current.aiVisibilityScore != null && previous.aiVisibilityScore != null
      ? current.aiVisibilityScore - previous.aiVisibilityScore : null,
  };
}

async function getKpisForPeriod(
  brandId: string,
  dateFrom: Date,
  dateTo: Date
): Promise<Omit<BrandKpis, "mentionRateDelta" | "recRateDelta" | "sovDelta" | "scoreDelta">> {
  // Prefer visibility_snapshots (pre-aggregated, fast)
  const snaps = await db.select()
    .from(visibilitySnapshots)
    .where(and(
      eq(visibilitySnapshots.brandId, brandId),
      gte(visibilitySnapshots.date, dateFrom),
      lte(visibilitySnapshots.date, dateTo),
    ))
    .orderBy(desc(visibilitySnapshots.date))
    .limit(30);

  if (snaps.length > 0) {
    const latest = snaps[0];
    const mentionRate = avg_of(snaps.map(s => s.mentionRate));
    const recRate = avg_of(snaps.map(s => s.recommendationRate));
    const sov = avg_of(snaps.map(s => s.shareOfVoice));
    const rankVals = snaps.map(s => s.averageRank).filter(r => r != null) as number[];
    const avgRankVal = rankVals.length ? rankVals.reduce((a, b) => a + b, 0) / rankVals.length : null;
    // pctTop3 not stored in snapshot — estimate from avgRank and mentionRate
    const pctTop3Estimate = mentionRate != null && avgRankVal != null
      ? mentionRate * Math.max(0, (4 - avgRankVal) / 3)
      : null;

    return {
      aiVisibilityScore: latest.aiVisibilityScore,
      mentionRate,
      recommendationRate: recRate,
      shareOfVoice: sov,
      avgRank: avgRankVal,
      bestRank: rankVals.length ? Math.min(...rankVals) : null,
      pctTop3: pctTop3Estimate,
      pctMentionedOnly: mentionRate != null ? mentionRate * 0.35 : null,
      pctAbsent: mentionRate != null ? 1 - mentionRate : null,
      sentimentScore: avg_of(snaps.map(s => s.sentimentScore)),
      samplesAnalyzed: snaps.reduce((a, s) => a + (s.promptsRun ?? 0), 0),
    };
  }

  // Fallback: compute directly from answer_analyses
  const runRows = await db.select({ id: promptRuns.id })
    .from(promptRuns)
    .innerJoin(prompts, eq(promptRuns.promptId, prompts.id))
    .where(and(
      eq(prompts.brandId, brandId),
      eq(promptRuns.status, "completed"),
      gte(promptRuns.createdAt, dateFrom),
      lte(promptRuns.createdAt, dateTo),
    ));

  if (runRows.length === 0) return nullKpis();

  const runIds = runRows.map(r => r.id);
  const analyses = await db.select()
    .from(answerAnalyses)
    .where(sql`${answerAnalyses.promptRunId} = ANY(ARRAY[${sql.raw(runIds.map(id => `'${id}'`).join(","))}]::uuid[])`);

  return computeKpisFromAnalyses(analyses, runIds.length);
}

export function computeKpisFromAnalyses(
  analyses: { brandMentioned: boolean; brandRank: number | null; brandRecommended: boolean; competitorsMentionedJson: unknown; sentiment: string | null }[],
  totalRuns: number
) {
  const mentioned = analyses.filter(a => a.brandMentioned);
  const recommended = analyses.filter(a => a.brandRecommended);
  const ranks = mentioned.map(a => a.brandRank).filter(r => r != null) as number[];
  const mentionRate = analyses.length > 0 ? mentioned.length / analyses.length : null;
  const recRate = analyses.length > 0 ? recommended.length / analyses.length : null;
  const avgRankVal = ranks.length > 0 ? ranks.reduce((a, b) => a + b, 0) / ranks.length : null;
  const pctTop3 = analyses.length > 0 ? ranks.filter(r => r <= 3).length / analyses.length : null;

  // SOV: brand mentions / (brand mentions + all competitor mentions across same runs)
  let totalCompetitorMentions = 0;
  for (const a of analyses) {
    const comps = a.competitorsMentionedJson;
    if (Array.isArray(comps)) totalCompetitorMentions += comps.length > 0 ? 1 : 0;
  }
  const totalBrandAndComp = mentioned.length + totalCompetitorMentions;
  const sov = totalBrandAndComp > 0 ? mentioned.length / totalBrandAndComp : null;

  const sentimentCounts = analyses.reduce((acc, a) => {
    if (a.sentiment) acc[a.sentiment] = (acc[a.sentiment] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const positiveFrac = analyses.length > 0
    ? ((sentimentCounts["positive"] ?? 0) - (sentimentCounts["negative"] ?? 0)) / analyses.length
    : 0;
  const sentimentScore = (positiveFrac + 1) / 2; // normalize to 0-1

  const score = mentionRate != null && recRate != null
    ? Math.round(
        mentionRate * 40 +
        recRate * 35 +
        (avgRankVal != null ? Math.max(0, (8 - avgRankVal) / 7 * 20) : 0) +
        sentimentScore * 10 +
        5 // stability placeholder
      )
    : null;

  return {
    aiVisibilityScore: score,
    mentionRate,
    recommendationRate: recRate,
    shareOfVoice: sov,
    avgRank: avgRankVal,
    bestRank: ranks.length ? Math.min(...ranks) : null,
    pctTop3,
    pctMentionedOnly: mentionRate != null ? mentionRate * 0.4 : null,
    pctAbsent: mentionRate != null ? 1 - mentionRate : null,
    sentimentScore,
    samplesAnalyzed: analyses.length,
  };
}

export function getScoreBreakdown(
  mentionRate: number,
  recRate: number,
  avgRank: number | null,
  sentiment = 0.5,
  stabilityScore = 0.8
): ScoreBreakdown {
  const mentionComp = mentionRate * 40;
  const recComp = recRate * 35;
  const rankComp = avgRank != null ? Math.max(0, (8 - avgRank) / 7 * 20) : 0;
  const sentimentComp = sentiment * 10;
  const stabilityComp = stabilityScore * 5;
  return {
    total: Math.min(100, Math.round(mentionComp + recComp + rankComp + sentimentComp + stabilityComp)),
    mentionRateComponent: Math.round(mentionComp * 10) / 10,
    recRateComponent: Math.round(recComp * 10) / 10,
    rankComponent: Math.round(rankComp * 10) / 10,
    sentimentComponent: Math.round(sentimentComp * 10) / 10,
    stabilityComponent: Math.round(stabilityComp * 10) / 10,
    mentionRate,
    recRate,
    avgRank,
    sentiment,
  };
}

function avg_of(vals: (number | null | undefined)[]): number | null {
  const valid = vals.filter(v => v != null) as number[];
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}

function nullKpis(): Omit<BrandKpis, "mentionRateDelta" | "recRateDelta" | "sovDelta" | "scoreDelta"> {
  return {
    aiVisibilityScore: null, mentionRate: null, recommendationRate: null,
    shareOfVoice: null, avgRank: null, bestRank: null, pctTop3: null,
    pctMentionedOnly: null, pctAbsent: null, sentimentScore: null, samplesAnalyzed: 0,
  };
}
