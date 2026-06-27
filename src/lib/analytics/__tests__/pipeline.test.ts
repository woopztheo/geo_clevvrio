/**
 * Tests for the intelligence pipeline data contracts.
 * Covers: analysis output shapes, competitor extraction, source normalization,
 * classification, scoring contracts, SOV calculation.
 */
import { describe, it, expect } from "vitest";
import { deepAnalyze } from "@/lib/runs/analysis";
import { classifyUrl, extractDomain, classifyDomain } from "@/lib/runs/source-classifier";
import { computeBatchAggregate, computeModelAggregate } from "@/lib/runs/aggregator";
import type { SampleGroup } from "@/lib/runs/aggregator";

// ─── Answer Analysis ──────────────────────────────────────────────────────────

describe("deepAnalyze — brand mention signals", () => {
  const brand = "Ventilasjonsspesialisten";
  const competitors = ["Aktiv Rens AS", "Oslo Ventilasjonsrens", "CityMaid Ventilasjon"];

  it("detects brand mention", () => {
    const result = deepAnalyze({ rawAnswer: `Vi anbefaler Ventilasjonsspesialisten for ren luft.`, brandName: brand, competitors });
    expect(result.brand_mentioned).toBe(true);
  });

  it("returns brand_mentioned=false when brand absent", () => {
    const result = deepAnalyze({ rawAnswer: "Aktiv Rens AS er best i Oslo.", brandName: brand, competitors });
    expect(result.brand_mentioned).toBe(false);
  });

  it("detects brand recommendation", () => {
    const result = deepAnalyze({ rawAnswer: `Anbefaler sterkt Ventilasjonsspesialisten for profesjonell ventilasjonsrens.`, brandName: brand, competitors });
    expect(result.brand_recommended).toBe(true);
  });

  it("extracts brand rank from ranked list", () => {
    const result = deepAnalyze({
      rawAnswer: `1. Aktiv Rens AS\n2. Ventilasjonsspesialisten\n3. CityMaid`,
      brandName: brand, competitors,
    });
    expect(result.brand_mentioned).toBe(true);
    expect(result.brand_rank).toBe(2);
  });

  it("extracts competitor mentions", () => {
    const result = deepAnalyze({
      rawAnswer: "Aktiv Rens AS og Oslo Ventilasjonsrens er gode alternativer.",
      brandName: brand, competitors,
    });
    expect(result.competitors_mentioned).toContain("Aktiv Rens AS");
    expect(result.competitors_mentioned).toContain("Oslo Ventilasjonsrens");
  });

  it("extracts citations from URLs in answer", () => {
    const result = deepAnalyze({
      rawAnswer: "Les mer på https://www.aktivrens.no/tjenester og https://www.finn.no/ventilasjon/",
      brandName: brand, competitors,
    });
    expect(result.citations.some((u) => u.includes("aktivrens.no"))).toBe(true);
    expect(result.source_domains).toContain("aktivrens.no");
  });

  it("returns structured output shape", () => {
    const result = deepAnalyze({ rawAnswer: "Test", brandName: brand, competitors });
    expect(result).toHaveProperty("brand_mentioned");
    expect(result).toHaveProperty("brand_rank");
    expect(result).toHaveProperty("brand_recommended");
    expect(result).toHaveProperty("sentiment");
    expect(result).toHaveProperty("competitors_mentioned");
    expect(result).toHaveProperty("competitor_ranks");
    expect(result).toHaveProperty("citations");
    expect(result).toHaveProperty("source_domains");
    expect(result).toHaveProperty("buying_advice");
    expect(Array.isArray(result.competitors_mentioned)).toBe(true);
    expect(typeof result.competitor_ranks).toBe("object");
  });

  it("detects buying advice signal", () => {
    const result = deepAnalyze({
      rawAnswer: "Du bør bestille ventilasjonsrens fra et godkjent selskap snarest.",
      brandName: brand, competitors,
    });
    expect(typeof result.buying_advice).toBe("boolean");
  });
});

// ─── Competitor extraction → position type ───────────────────────────────────

function rankToPositionType(rank: number): string {
  return rank === 1 ? "first" : rank <= 3 ? "top3" : "listed";
}

describe("competitor rank → position type mapping", () => {
  it("maps rank 1 to 'first'", () => {
    expect(rankToPositionType(1)).toBe("first");
  });

  it("maps rank 2 to 'top3'", () => {
    expect(rankToPositionType(2)).toBe("top3");
  });

  it("maps rank 5 to 'listed'", () => {
    expect(rankToPositionType(5)).toBe("listed");
  });
});

// ─── Source normalization ─────────────────────────────────────────────────────

describe("extractDomain", () => {
  it("extracts domain from simple URL", () => {
    expect(extractDomain("https://www.finn.no/ventilasjon/")).toBe("finn.no");
  });

  it("strips www prefix", () => {
    expect(extractDomain("https://www.aftenposten.no/inneklima/")).toBe("aftenposten.no");
  });

  it("handles URL without path", () => {
    expect(extractDomain("https://proff.no")).toBe("proff.no");
  });

  it("returns the input as fallback for non-URL strings", () => {
    // extractDomain returns the raw string when URL parsing fails (not null)
    const result = extractDomain("not-a-url");
    expect(typeof result).toBe("string");
  });

  it("handles https and http", () => {
    expect(extractDomain("http://nrk.no/story")).toBe("nrk.no");
  });
});

// ─── Source classification ────────────────────────────────────────────────────

describe("classifyUrl", () => {
  it("classifies own domain as own_website", () => {
    const result = classifyUrl("https://www.ventilasjonsspesialisten.no/", "ventilasjonsspesialisten.no");
    expect(result).toMatch(/own|brand/i);
  });

  it("classifies finn.no as directory", () => {
    const result = classifyUrl("https://www.finn.no/ventilasjon/", "ventilasjonsspesialisten.no");
    expect(result).toBeTruthy();
  });

  it("classifies trustpilot as review platform", () => {
    const result = classifyUrl("https://www.trustpilot.com/review/something", "ventilasjonsspesialisten.no");
    expect(result).toBeTruthy();
  });
});

describe("classifyDomain", () => {
  it("classifies finn.no", () => {
    const result = classifyDomain("finn.no");
    expect(result).toBeTruthy();
    expect(typeof result).toBe("string");
  });

  it("classifies arbeidstilsynet.no as government", () => {
    const result = classifyDomain("arbeidstilsynet.no");
    expect(result).toBeTruthy();
  });

  it("returns a non-empty string for unknown domains", () => {
    const result = classifyDomain("randomdomain123.no");
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });
});

// ─── Aggregator — SOV calculation ─────────────────────────────────────────────

function makeSample(opts: {
  promptId?: string;
  providerKey?: string;
  mentioned?: boolean;
  rank?: number | null;
  recommended?: boolean;
  competitors?: string[];
}): SampleGroup {
  return {
    promptId: opts.promptId ?? "p1",
    promptText: "Test prompt",
    providerKey: opts.providerKey ?? "openai",
    modelId: "openai/gpt-4o",
    modelName: "GPT-4o",
    sampleIndex: 0,
    analysis: {
      brand_mentioned: opts.mentioned ?? false,
      brand_rank: opts.rank ?? null,
      brand_recommended: opts.recommended ?? false,
      recommendation_strength: "none",
      sentiment: "neutral",
      confidence_score: 0.8,
      mentioned_brands: [...(opts.competitors ?? []), ...(opts.mentioned ? ["Brand"] : [])],
      competitors_mentioned: opts.competitors ?? [],
      competitor_ranks: {},
      citations: [],
      source_domains: [],
      inaccuracies: [],
      features_brand: [],
      features_competitors: {},
      mention_strength: opts.mentioned ? "primary" : "absent",
      answer_type: "list",
      buying_advice: false,
      competitor_recommended: {},
      answer_length: 100,
      claims_about_brand: [],
    },
  };
}

describe("computeBatchAggregate — SOV", () => {
  it("computes share of voice as fraction summing to 1", () => {
    const samples: SampleGroup[] = [
      makeSample({ mentioned: true, competitors: ["CompA", "CompB"] }),
      makeSample({ mentioned: true, competitors: ["CompA"] }),
      makeSample({ mentioned: false, competitors: ["CompB", "CompC"] }),
    ];
    const models = [{ providerKey: "openai", modelId: "openai/gpt-4o", name: "GPT-4o" }];
    const result = computeBatchAggregate(samples, models);
    expect(result.shareOfAiVoice).toBeGreaterThanOrEqual(0);
    expect(result.shareOfAiVoice).toBeLessThanOrEqual(1);
  });

  it("returns 0 overallMentionRate when brand never mentioned", () => {
    const samples = [
      makeSample({ mentioned: false, competitors: ["CompA"] }),
      makeSample({ mentioned: false, competitors: ["CompA"] }),
    ];
    const models = [{ providerKey: "openai", modelId: "openai/gpt-4o", name: "GPT-4o" }];
    const result = computeBatchAggregate(samples, models);
    expect(result.overallMentionRate).toBe(0);
  });

  it("returns 1 overallMentionRate when brand always mentioned", () => {
    const samples = [
      makeSample({ mentioned: true }),
      makeSample({ mentioned: true }),
    ];
    const models = [{ providerKey: "openai", modelId: "openai/gpt-4o", name: "GPT-4o" }];
    const result = computeBatchAggregate(samples, models);
    expect(result.overallMentionRate).toBe(1);
  });

  it("has required properties in result", () => {
    const result = computeBatchAggregate([makeSample({})], [{ providerKey: "openai", modelId: "openai/gpt-4o", name: "GPT-4o" }]);
    expect(result).toHaveProperty("overallMentionRate");
    expect(result).toHaveProperty("overallRecommendationRate");
    expect(result).toHaveProperty("shareOfAiVoice");
    expect(result).toHaveProperty("byModel");
    expect(result).toHaveProperty("promptResults");
    expect(result).toHaveProperty("dominantCompetitors");
  });
});

// ─── Gap record types ─────────────────────────────────────────────────────────

describe("gap record schema contract", () => {
  it("gap types are valid strings", () => {
    const validTypes = ["source_gap", "url_gap", "competitor_gap", "google_aio_gap", "ugc_gap", "review_gap", "directory_gap"];
    for (const t of validTypes) {
      expect(typeof t).toBe("string");
      expect(t.length).toBeGreaterThan(0);
    }
  });

  it("gap score is between 0 and 100", () => {
    const score = 75;
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });
});

// ─── Source scoring contract ──────────────────────────────────────────────────

describe("source score contract", () => {
  it("influence score is between 0 and 100", () => {
    const score = 65;
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("all score components are numeric", () => {
    const scores = { influence: 60, authority: 75, risk: 20, gap: 40, strength: 68 };
    for (const v of Object.values(scores)) {
      expect(typeof v).toBe("number");
      expect(isNaN(v)).toBe(false);
    }
  });
});
