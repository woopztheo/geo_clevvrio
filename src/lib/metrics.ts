// Metrics calculation engine for clevvr.io

interface RunDataPoint {
  brandMentioned: boolean;
  brandRank: number | null;
  brandRecommended: boolean;
  recommendationStrength: number | null;
  sentiment: "positive" | "neutral" | "mixed" | "negative" | null;
  confidenceScore: number | null;
  shareInSet: number; // 0..1 — is this brand mentioned vs total brands in answer
}

const SENTIMENT_SCORES: Record<string, number> = {
  positive: 1,
  neutral: 0,
  mixed: -0.25,
  negative: -1,
};

export function calculateMentionRate(runs: RunDataPoint[]): number {
  if (runs.length === 0) return 0;
  return runs.filter((r) => r.brandMentioned).length / runs.length;
}

export function calculateAverageRank(runs: RunDataPoint[]): number | null {
  const ranked = runs.filter((r) => r.brandMentioned && r.brandRank !== null);
  if (ranked.length === 0) return null;
  const sum = ranked.reduce((acc, r) => acc + (r.brandRank ?? 0), 0);
  return sum / ranked.length;
}

export function calculateRecommendationRate(runs: RunDataPoint[]): number {
  if (runs.length === 0) return 0;
  return runs.filter((r) => r.brandRecommended).length / runs.length;
}

export function calculateSentimentScore(runs: RunDataPoint[]): number {
  const withSentiment = runs.filter((r) => r.sentiment !== null && r.brandMentioned);
  if (withSentiment.length === 0) return 0;
  const sum = withSentiment.reduce((acc, r) => {
    return acc + (SENTIMENT_SCORES[r.sentiment ?? "neutral"] ?? 0);
  }, 0);
  return sum / withSentiment.length;
}

export function calculateShareOfVoice(runs: RunDataPoint[]): number {
  if (runs.length === 0) return 0;
  const sum = runs.reduce((acc, r) => acc + (r.brandMentioned ? 1 : 0), 0);
  return sum / runs.length;
}

export interface VisibilityScore {
  total: number;
  breakdown: {
    mentionRate: number;
    rankScore: number;
    recommendationRate: number;
    sentimentScore: number;
    shareOfVoice: number;
  };
}

/**
 * AI Visibility Score (0–100)
 *
 * Weights:
 * - Mention rate:        25%
 * - Rank score:          20% (1/rank, normalized)
 * - Recommendation rate: 25%
 * - Sentiment score:     15% (normalized from -1..1 to 0..1)
 * - Share of voice:      15%
 */
export function calculateVisibilityScore(runs: RunDataPoint[]): VisibilityScore {
  if (runs.length === 0) {
    return { total: 0, breakdown: { mentionRate: 0, rankScore: 0, recommendationRate: 0, sentimentScore: 0, shareOfVoice: 0 } };
  }

  const mentionRate = calculateMentionRate(runs);
  const avgRank = calculateAverageRank(runs);
  const rankScore = avgRank !== null ? Math.max(0, 1 - (avgRank - 1) / 5) : 0;
  const recommendationRate = calculateRecommendationRate(runs);
  const rawSentiment = calculateSentimentScore(runs);
  const sentimentScore = (rawSentiment + 1) / 2; // normalize to 0..1
  const shareOfVoice = calculateShareOfVoice(runs);

  const total = Math.round(
    mentionRate * 25 +
    rankScore * 20 +
    recommendationRate * 25 +
    sentimentScore * 15 +
    shareOfVoice * 15
  );

  return {
    total: Math.min(100, Math.max(0, total)),
    breakdown: {
      mentionRate,
      rankScore,
      recommendationRate,
      sentimentScore,
      shareOfVoice,
    },
  };
}

export interface TrendResult {
  direction: "up" | "down" | "neutral";
  delta: number;
  percentChange: number;
}

export function calculateTrend(current: number, previous: number): TrendResult {
  const delta = current - previous;
  const percentChange = previous > 0 ? (delta / previous) * 100 : 0;
  const direction: "up" | "down" | "neutral" =
    Math.abs(delta) < 0.01 ? "neutral" : delta > 0 ? "up" : "down";
  return { direction, delta, percentChange };
}
