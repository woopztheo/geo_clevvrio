import { describe, it, expect } from "vitest";
import { computeModelAggregate, computeBatchAggregate } from "../../runs/aggregator";
import type { SampleGroup } from "../../runs/aggregator";
import type { DeepAnalysis } from "../../runs/analysis";

function makeAnalysis(overrides: Partial<DeepAnalysis> = {}): DeepAnalysis {
  return {
    brand_mentioned: false,
    brand_rank: null,
    brand_recommended: false,
    mention_strength: "absent",
    recommendation_strength: "none",
    sentiment: "neutral",
    confidence_score: 0.5,
    mentioned_brands: [],
    competitors_mentioned: [],
    competitor_ranks: {},
    competitor_recommended: {},
    answer_type: "explanation",
    buying_advice: false,
    answer_length: 100,
    features_brand: [],
    features_competitors: {},
    claims_about_brand: [],
    inaccuracies: [],
    citations: [],
    source_domains: [],
    ...overrides,
  };
}

function makeSample(promptId: string, providerKey: string, analysis: Partial<DeepAnalysis> = {}): SampleGroup {
  return {
    promptId,
    promptText: "test prompt",
    providerKey,
    modelId: `${providerKey}/model`,
    modelName: providerKey,
    sampleIndex: 0,
    analysis: makeAnalysis(analysis),
  };
}

describe("computeModelAggregate", () => {
  it("computes mentionRate correctly", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true }),
      makeSample("p2", "openai", { brand_mentioned: true }),
      makeSample("p3", "openai", { brand_mentioned: false }),
      makeSample("p4", "openai", { brand_mentioned: false }),
    ];
    const result = computeModelAggregate(samples, "openai", "openai/gpt-4o", "GPT-4o");
    expect(result.mentionRate).toBe(0.5);
    expect(result.samplesRun).toBe(4);
  });

  it("computes recommendationRate correctly", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true, brand_recommended: true }),
      makeSample("p2", "openai", { brand_mentioned: true, brand_recommended: false }),
      makeSample("p3", "openai", { brand_mentioned: false }),
    ];
    const result = computeModelAggregate(samples, "openai", "openai/gpt-4o", "GPT-4o");
    expect(result.recommendationRate).toBeCloseTo(1 / 3);
  });

  it("computes avgRank from mentioned samples only", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true, brand_rank: 1 }),
      makeSample("p2", "openai", { brand_mentioned: true, brand_rank: 3 }),
      makeSample("p3", "openai", { brand_mentioned: false, brand_rank: null }),
    ];
    const result = computeModelAggregate(samples, "openai", "openai/gpt-4o", "GPT-4o");
    expect(result.avgRank).toBe(2);
    expect(result.bestRank).toBe(1);
    expect(result.worstRank).toBe(3);
  });

  it("counts competitor mentions correctly", () => {
    const samples = [
      makeSample("p1", "openai", { competitors_mentioned: ["Aktiv Rens AS", "Oslo Ventilasjonsrens"] }),
      makeSample("p2", "openai", { competitors_mentioned: ["Aktiv Rens AS"] }),
      makeSample("p3", "openai", { competitors_mentioned: [] }),
    ];
    const result = computeModelAggregate(samples, "openai", "openai/gpt-4o", "GPT-4o");
    expect(result.competitorMentionCounts["Aktiv Rens AS"]).toBe(2);
    expect(result.competitorMentionCounts["Oslo Ventilasjonsrens"]).toBe(1);
  });

  it("handles empty samples gracefully", () => {
    const result = computeModelAggregate(
      [makeSample("p1", "openai")],
      "openai", "openai/gpt-4o", "GPT-4o"
    );
    expect(result.mentionRate).toBe(0);
    expect(result.avgRank).toBeNull();
  });
});

describe("computeBatchAggregate — SOV", () => {
  it("computes SOV as brand_mentions / (brand + all competitor mentions)", () => {
    // 3 prompts: brand mentioned in 2, competitor in all 3
    const samples = [
      makeSample("p1", "openai", {
        brand_mentioned: true,
        mentioned_brands: ["BrandX", "Competitor A"],
        competitors_mentioned: ["Competitor A"],
      }),
      makeSample("p2", "openai", {
        brand_mentioned: true,
        mentioned_brands: ["BrandX", "Competitor A"],
        competitors_mentioned: ["Competitor A"],
      }),
      makeSample("p3", "openai", {
        brand_mentioned: false,
        mentioned_brands: ["Competitor A"],
        competitors_mentioned: ["Competitor A"],
      }),
    ];

    const result = computeBatchAggregate(samples, [{ providerKey: "openai", modelId: "openai/gpt-4o", name: "GPT-4o" }]);
    // brand appears in 2 out of 3 total brand-entity appearances (2+3=5 total mentions)
    // shareOfAiVoice = 2 / 5 = 0.4
    expect(result.shareOfAiVoice).toBeCloseTo(2 / 5);
  });

  it("SOV is 0 when brand never mentioned", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: false, mentioned_brands: ["Competitor A"] }),
      makeSample("p2", "openai", { brand_mentioned: false, mentioned_brands: ["Competitor A"] }),
    ];
    const result = computeBatchAggregate(samples, [{ providerKey: "openai", modelId: "gpt4o", name: "GPT-4o" }]);
    expect(result.shareOfAiVoice).toBe(0);
  });

  it("SOV is 1 when only brand is mentioned", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true, mentioned_brands: ["BrandX"] }),
      makeSample("p2", "openai", { brand_mentioned: true, mentioned_brands: ["BrandX"] }),
    ];
    const result = computeBatchAggregate(samples, [{ providerKey: "openai", modelId: "gpt4o", name: "GPT-4o" }]);
    expect(result.shareOfAiVoice).toBe(1);
  });
});

describe("computeBatchAggregate — overall KPIs", () => {
  it("computes overall mention and rec rates", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true, brand_recommended: true }),
      makeSample("p2", "openai", { brand_mentioned: true, brand_recommended: false }),
      makeSample("p3", "openai", { brand_mentioned: false }),
      makeSample("p4", "openai", { brand_mentioned: false }),
    ];
    const result = computeBatchAggregate(samples, [{ providerKey: "openai", modelId: "gpt4o", name: "GPT-4o" }]);
    expect(result.overallMentionRate).toBe(0.5);
    expect(result.overallRecommendationRate).toBe(0.25);
  });

  it("identifies best and worst model by mention rate", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true }),
      makeSample("p2", "openai", { brand_mentioned: true }),
      makeSample("p3", "anthropic", { brand_mentioned: false }),
      makeSample("p4", "anthropic", { brand_mentioned: false }),
    ];
    const result = computeBatchAggregate(samples, [
      { providerKey: "openai", modelId: "gpt4o", name: "GPT-4o" },
      { providerKey: "anthropic", modelId: "claude", name: "Claude" },
    ]);
    expect(result.bestModel).toBe("GPT-4o");
    expect(result.worstModel).toBe("Claude");
  });

  it("identifies dominant competitor", () => {
    const samples = [
      makeSample("p1", "openai", {
        brand_mentioned: false,
        mentioned_brands: ["Aktiv Rens AS"],
        competitors_mentioned: ["Aktiv Rens AS"],
        competitor_ranks: { "Aktiv Rens AS": 1 },
        brand_rank: null,
      }),
      makeSample("p2", "openai", {
        brand_mentioned: false,
        mentioned_brands: ["Aktiv Rens AS"],
        competitors_mentioned: ["Aktiv Rens AS"],
        competitor_ranks: { "Aktiv Rens AS": 1 },
        brand_rank: null,
      }),
    ];
    const result = computeBatchAggregate(samples, [{ providerKey: "openai", modelId: "gpt4o", name: "GPT-4o" }]);
    expect(result.dominantCompetitors[0].name).toBe("Aktiv Rens AS");
    expect(result.dominantCompetitors[0].winCount).toBe(2);
  });
});

describe("computeBatchAggregate — cross-model consistency", () => {
  it("consistency=1 when all models agree on brand mention", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true }),
      makeSample("p1", "anthropic", { brand_mentioned: true }),
    ];
    const result = computeBatchAggregate(samples, [
      { providerKey: "openai", modelId: "gpt4o", name: "GPT-4o" },
      { providerKey: "anthropic", modelId: "claude", name: "Claude" },
    ]);
    expect(result.crossModelConsistency).toBe(1);
  });

  it("consistency<1 when models disagree on brand mention", () => {
    const samples = [
      makeSample("p1", "openai", { brand_mentioned: true }),
      makeSample("p1", "anthropic", { brand_mentioned: false }),
    ];
    const result = computeBatchAggregate(samples, [
      { providerKey: "openai", modelId: "gpt4o", name: "GPT-4o" },
      { providerKey: "anthropic", modelId: "claude", name: "Claude" },
    ]);
    expect(result.crossModelConsistency).toBeLessThan(1);
  });
});
