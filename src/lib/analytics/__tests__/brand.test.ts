import { describe, it, expect } from "vitest";
import { getScoreBreakdown, computeKpisFromAnalyses } from "../brand";

describe("getScoreBreakdown", () => {
  it("computes score components correctly", () => {
    const result = getScoreBreakdown(0.6, 0.4, 2.0, 0.7);
    // mentionComp = 0.6 * 40 = 24
    // recComp = 0.4 * 35 = 14
    // rankComp = (8-2)/7 * 20 = 6/7 * 20 ≈ 17.14
    // sentimentComp = 0.7 * 10 = 7
    // stabilityComp = 0.8 * 5 = 4
    expect(result.mentionRateComponent).toBeCloseTo(24, 0);
    expect(result.recRateComponent).toBeCloseTo(14, 0);
    expect(result.rankComponent).toBeGreaterThan(17);
    expect(result.sentimentComponent).toBeCloseTo(7, 0);
    expect(result.total).toBeGreaterThan(0);
    expect(result.total).toBeLessThanOrEqual(100);
  });

  it("caps total at 100", () => {
    const result = getScoreBreakdown(1, 1, 1, 1, 1);
    expect(result.total).toBeLessThanOrEqual(100);
  });

  it("returns 0 rank component when avgRank is null", () => {
    const result = getScoreBreakdown(0.5, 0.3, null);
    expect(result.rankComponent).toBe(0);
  });

  it("rank component is 0 when avgRank exceeds 8", () => {
    const result = getScoreBreakdown(0.5, 0.3, 10);
    expect(result.rankComponent).toBe(0);
  });

  it("rank component is max when avgRank=1", () => {
    const r1 = getScoreBreakdown(0.5, 0.3, 1);
    const r5 = getScoreBreakdown(0.5, 0.3, 5);
    expect(r1.rankComponent).toBeGreaterThan(r5.rankComponent);
  });
});

describe("computeKpisFromAnalyses", () => {
  function makeAnalysis(brandMentioned: boolean, brandRank: number | null, brandRecommended: boolean, competitors: string[] = [], sentiment = "neutral") {
    return {
      brandMentioned,
      brandRank,
      brandRecommended,
      competitorsMentionedJson: competitors,
      sentiment,
    };
  }

  it("computes mentionRate correctly", () => {
    const analyses = [
      makeAnalysis(true, 1, true),
      makeAnalysis(true, 2, false),
      makeAnalysis(false, null, false),
      makeAnalysis(false, null, false),
    ];
    const result = computeKpisFromAnalyses(analyses, 4);
    expect(result.mentionRate).toBe(0.5);
  });

  it("computes recommendationRate correctly", () => {
    const analyses = [
      makeAnalysis(true, 1, true),
      makeAnalysis(true, 2, true),
      makeAnalysis(false, null, false),
    ];
    const result = computeKpisFromAnalyses(analyses, 3);
    expect(result.recommendationRate).toBeCloseTo(2 / 3);
  });

  it("computes avgRank from mentioned samples only", () => {
    const analyses = [
      makeAnalysis(true, 1, false),
      makeAnalysis(true, 3, false),
      makeAnalysis(false, null, false),
    ];
    const result = computeKpisFromAnalyses(analyses, 3);
    expect(result.avgRank).toBe(2);
  });

  it("computes SOV correctly", () => {
    // brand mentioned in 2 runs; competitors mentioned in those same 2 runs + 1 more
    const analyses = [
      makeAnalysis(true, 1, false, ["Aktiv Rens AS"]),   // brand + 1 comp
      makeAnalysis(true, 2, false, ["Aktiv Rens AS"]),   // brand + 1 comp
      makeAnalysis(false, null, false, ["Aktiv Rens AS"]), // 0 brand + 1 comp
    ];
    const result = computeKpisFromAnalyses(analyses, 3);
    // brand mentions = 2, runs with competitor mentions = 3
    // total = 2 + 3 = 5
    // SOV = 2/5 = 0.4
    expect(result.shareOfVoice).toBeCloseTo(0.4);
  });

  it("SOV is null when no brand or competitor mentions", () => {
    const analyses = [
      makeAnalysis(false, null, false, []),
      makeAnalysis(false, null, false, []),
    ];
    const result = computeKpisFromAnalyses(analyses, 2);
    expect(result.shareOfVoice).toBeNull();
  });

  it("pctAbsent = 1 - mentionRate", () => {
    const analyses = [
      makeAnalysis(true, 1, false),
      makeAnalysis(false, null, false),
    ];
    const result = computeKpisFromAnalyses(analyses, 2);
    expect(result.pctAbsent).toBeCloseTo(0.5);
  });

  it("returns nullKpis structure when analyses is empty", () => {
    const result = computeKpisFromAnalyses([], 0);
    expect(result.mentionRate).toBeNull();
    expect(result.shareOfVoice).toBeNull();
  });

  it("computes positive aiVisibilityScore", () => {
    const analyses = [
      makeAnalysis(true, 1, true, [], "positive"),
      makeAnalysis(true, 2, true, [], "positive"),
      makeAnalysis(false, null, false, [], "neutral"),
    ];
    const result = computeKpisFromAnalyses(analyses, 3);
    expect(result.aiVisibilityScore).toBeGreaterThan(0);
    expect(result.aiVisibilityScore).toBeLessThanOrEqual(100);
  });
});

describe("getScoreBreakdown — formula invariants", () => {
  it("score increases with mentionRate", () => {
    const low = getScoreBreakdown(0.3, 0.2, 3, 0.5);
    const high = getScoreBreakdown(0.8, 0.2, 3, 0.5);
    expect(high.total).toBeGreaterThan(low.total);
  });

  it("score increases with recRate", () => {
    const low = getScoreBreakdown(0.5, 0.1, 3, 0.5);
    const high = getScoreBreakdown(0.5, 0.8, 3, 0.5);
    expect(high.total).toBeGreaterThan(low.total);
  });

  it("score increases with better rank (lower number)", () => {
    const worse = getScoreBreakdown(0.5, 0.3, 5, 0.5);
    const better = getScoreBreakdown(0.5, 0.3, 1, 0.5);
    expect(better.total).toBeGreaterThan(worse.total);
  });

  it("components sum approximately to total", () => {
    const r = getScoreBreakdown(0.6, 0.4, 2, 0.7, 0.8);
    const componentSum = r.mentionRateComponent + r.recRateComponent + r.rankComponent + r.sentimentComponent + r.stabilityComponent;
    expect(Math.abs(r.total - componentSum)).toBeLessThan(2); // rounding tolerance
  });
});
