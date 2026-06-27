import { describe, it, expect } from "vitest";
import {
  calculateMentionRate,
  calculateAverageRank,
  calculateRecommendationRate,
  calculateSentimentScore,
  calculateVisibilityScore,
  calculateTrend,
} from "@/lib/metrics";

const run = (overrides = {}) => ({
  brandMentioned: true,
  brandRank: 1,
  brandRecommended: true,
  recommendationStrength: 0.8,
  sentiment: "positive" as const,
  confidenceScore: 0.9,
  shareInSet: 0.5,
  ...overrides,
});

describe("calculateMentionRate", () => {
  it("returns 0 for empty input", () => {
    expect(calculateMentionRate([])).toBe(0);
  });

  it("returns 1 when all mentioned", () => {
    expect(calculateMentionRate([run(), run()])).toBe(1);
  });

  it("returns 0.5 when half mentioned", () => {
    expect(calculateMentionRate([run(), run({ brandMentioned: false })])).toBe(0.5);
  });
});

describe("calculateAverageRank", () => {
  it("returns null when no mentioned runs", () => {
    expect(calculateAverageRank([run({ brandMentioned: false })])).toBeNull();
  });

  it("returns null for empty input", () => {
    expect(calculateAverageRank([])).toBeNull();
  });

  it("returns correct average rank", () => {
    expect(calculateAverageRank([run({ brandRank: 1 }), run({ brandRank: 3 })])).toBe(2);
  });

  it("ignores null ranks", () => {
    expect(calculateAverageRank([run({ brandRank: 2 }), run({ brandRank: null })])).toBe(2);
  });
});

describe("calculateRecommendationRate", () => {
  it("returns 0 for empty input", () => {
    expect(calculateRecommendationRate([])).toBe(0);
  });

  it("returns correct rate", () => {
    expect(calculateRecommendationRate([
      run({ brandRecommended: true }),
      run({ brandRecommended: false }),
      run({ brandRecommended: false }),
    ])).toBeCloseTo(1 / 3);
  });
});

describe("calculateSentimentScore", () => {
  it("returns 0 for empty input", () => {
    expect(calculateSentimentScore([])).toBe(0);
  });

  it("returns 0 when not mentioned (sentiment ignored)", () => {
    expect(calculateSentimentScore([run({ brandMentioned: false, sentiment: "positive" })])).toBe(0);
  });

  it("returns 1 for all positive", () => {
    expect(calculateSentimentScore([run({ sentiment: "positive" }), run({ sentiment: "positive" })])).toBe(1);
  });

  it("returns -1 for all negative", () => {
    expect(calculateSentimentScore([run({ sentiment: "negative" })])).toBe(-1);
  });
});

describe("calculateVisibilityScore", () => {
  it("returns 0 for empty input", () => {
    expect(calculateVisibilityScore([]).total).toBe(0);
  });

  it("returns 100 for perfect inputs", () => {
    const perfect = run({ brandRank: 1, sentiment: "positive", brandMentioned: true, brandRecommended: true });
    const result = calculateVisibilityScore([perfect, perfect]);
    expect(result.total).toBe(100);
  });

  it("returns lower score for rank 5 vs rank 1", () => {
    const rank1 = calculateVisibilityScore([run({ brandRank: 1 })]).total;
    const rank5 = calculateVisibilityScore([run({ brandRank: 5 })]).total;
    expect(rank1).toBeGreaterThan(rank5);
  });

  it("stays within 0–100 bounds", () => {
    const worst = run({ brandMentioned: false, brandRecommended: false, sentiment: "negative", brandRank: null, shareInSet: 0 });
    const result = calculateVisibilityScore([worst]);
    expect(result.total).toBeGreaterThanOrEqual(0);
    expect(result.total).toBeLessThanOrEqual(100);
  });

  it("returns breakdown with all expected keys", () => {
    const result = calculateVisibilityScore([run()]);
    expect(result.breakdown).toHaveProperty("mentionRate");
    expect(result.breakdown).toHaveProperty("rankScore");
    expect(result.breakdown).toHaveProperty("recommendationRate");
    expect(result.breakdown).toHaveProperty("sentimentScore");
    expect(result.breakdown).toHaveProperty("shareOfVoice");
  });
});

describe("calculateTrend", () => {
  it("returns up when current > previous", () => {
    const t = calculateTrend(70, 60);
    expect(t.direction).toBe("up");
    expect(t.delta).toBeCloseTo(10);
  });

  it("returns down when current < previous", () => {
    const t = calculateTrend(50, 70);
    expect(t.direction).toBe("down");
    expect(t.delta).toBeCloseTo(-20);
  });

  it("returns neutral for tiny delta", () => {
    const t = calculateTrend(60.005, 60.0);
    expect(t.direction).toBe("neutral");
  });

  it("returns 0 percentChange when previous is 0", () => {
    expect(calculateTrend(50, 0).percentChange).toBe(0);
  });
});
