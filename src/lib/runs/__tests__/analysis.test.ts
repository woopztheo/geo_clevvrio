import { describe, it, expect } from "vitest";
import { deepAnalyze } from "../analysis";

const BRAND = "Ventilasjonsspesialisten";
const COMPETITORS = ["Aktiv Rens AS", "Oslo Ventilasjonsrens", "CityMaid Ventilasjon"];

describe("deepAnalyze — brand detection", () => {
  it("detects brand when mentioned by exact name", () => {
    const result = deepAnalyze({
      rawAnswer: "Vi anbefaler Ventilasjonsspesialisten for profesjonell ventilasjonsrens.",
      brandName: BRAND,
      competitors: COMPETITORS,
    });
    expect(result.brand_mentioned).toBe(true);
  });

  it("returns brand_mentioned=false when brand is absent", () => {
    const result = deepAnalyze({
      rawAnswer: "Aktiv Rens AS og Oslo Ventilasjonsrens er gode alternativer.",
      brandName: BRAND,
      competitors: COMPETITORS,
    });
    expect(result.brand_mentioned).toBe(false);
    expect(result.brand_rank).toBeNull();
    expect(result.mention_strength).toBe("absent");
  });

  it("is case-insensitive for brand detection", () => {
    const result = deepAnalyze({
      rawAnswer: "ventilasjonsspesialisten er ledende i bransjen.",
      brandName: BRAND,
      competitors: COMPETITORS,
    });
    expect(result.brand_mentioned).toBe(true);
  });
});

describe("deepAnalyze — rank extraction", () => {
  it("extracts rank=1 from numbered list", () => {
    const answer = `
1. Ventilasjonsspesialisten — sertifisert og pålitelig
2. Aktiv Rens AS — rimelig alternativ
3. Oslo Ventilasjonsrens — lokal leverandør
    `.trim();
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.brand_mentioned).toBe(true);
    expect(result.brand_rank).toBe(1);
    expect(result.mention_strength).toBe("primary");
  });

  it("extracts rank=2 when brand is second in numbered list", () => {
    const answer = `
1. Aktiv Rens AS — topp valg
2. Ventilasjonsspesialisten — godt alternativ
3. Oslo Ventilasjonsrens
    `.trim();
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.brand_rank).toBe(2);
  });

  it("falls back to text-order rank when no numbered list", () => {
    const answer = "Aktiv Rens AS er kjent i bransjen. Ventilasjonsspesialisten er også en god aktør.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.brand_rank).toBe(2);
  });
});

describe("deepAnalyze — competitor extraction", () => {
  it("identifies all mentioned competitors", () => {
    const answer = "Aktiv Rens AS og Oslo Ventilasjonsrens nevnes ofte. Ventilasjonsspesialisten er også populær.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.competitors_mentioned).toContain("Aktiv Rens AS");
    expect(result.competitors_mentioned).toContain("Oslo Ventilasjonsrens");
    expect(result.competitors_mentioned).not.toContain("CityMaid Ventilasjon");
  });

  it("extracts competitor ranks from numbered list", () => {
    const answer = `
1. Aktiv Rens AS
2. Ventilasjonsspesialisten
3. CityMaid Ventilasjon
    `.trim();
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.competitor_ranks["Aktiv Rens AS"]).toBe(1);
    expect(result.competitor_ranks["CityMaid Ventilasjon"]).toBe(3);
  });
});

describe("deepAnalyze — recommendation detection", () => {
  it("detects recommendation from Norwegian keyword", () => {
    const answer = "Vi anbefaler Ventilasjonsspesialisten for alle typer ventilasjonsrens.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.brand_recommended).toBe(true);
  });

  it("detects recommendation when rank=1 in list", () => {
    const answer = `
1. Ventilasjonsspesialisten — best i test
2. Aktiv Rens AS
    `.trim();
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.brand_recommended).toBe(true);
    expect(result.recommendation_strength).toBe("strong");
  });

  it("no recommendation when brand not mentioned", () => {
    const result = deepAnalyze({
      rawAnswer: "Aktiv Rens AS er en god leverandør.",
      brandName: BRAND,
      competitors: COMPETITORS,
    });
    expect(result.brand_recommended).toBe(false);
    expect(result.recommendation_strength).toBe("none");
  });
});

describe("deepAnalyze — sentiment", () => {
  it("detects positive sentiment from Norwegian keywords", () => {
    const answer = "Ventilasjonsspesialisten er svært profesjonell og pålitelig.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.sentiment).toBe("positive");
  });

  it("detects negative sentiment", () => {
    const answer = "Ventilasjonsspesialisten har fått klager om dårlig kommunikasjon.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.sentiment).toBe("negative");
  });

  it("returns neutral when no signal words", () => {
    const answer = "Ventilasjonsspesialisten tilbyr ventilasjonsrens i hele landet.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.sentiment).toBe("neutral");
  });
});

describe("deepAnalyze — answer type", () => {
  it("classifies numbered list as list", () => {
    const answer = "1. Ventilasjonsspesialisten\n2. Aktiv Rens AS\n3. Oslo Ventilasjonsrens";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.answer_type).toBe("list");
  });

  it("classifies comparison answers", () => {
    const answer = "Sammenlignet med Aktiv Rens AS tilbyr Ventilasjonsspesialisten bedre dokumentasjon.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.answer_type).toBe("comparison");
  });
});

describe("deepAnalyze — source extraction", () => {
  it("extracts URLs from answer text", () => {
    const answer = "Se mer på https://ventilasjonsspesialisten.no og https://finn.no for sammenligning.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.citations).toHaveLength(2);
    expect(result.source_domains).toContain("ventilasjonsspesialisten.no");
    expect(result.source_domains).toContain("finn.no");
  });
});

describe("deepAnalyze — feature keywords", () => {
  it("extracts brand features when keywords match", () => {
    const answer = "Ventilasjonsspesialisten tilbyr sertifisert ventilasjonsrens med dokumentasjon.";
    const result = deepAnalyze({
      rawAnswer: answer,
      brandName: BRAND,
      competitors: COMPETITORS,
      featureKeywords: ["sertifisert", "ventilasjonsrens", "dokumentasjon"],
    });
    expect(result.features_brand).toContain("sertifisert");
    expect(result.features_brand).toContain("ventilasjonsrens");
  });

  it("returns empty features when no keywords provided", () => {
    const answer = "Ventilasjonsspesialisten er bra.";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.features_brand).toHaveLength(0);
  });
});

describe("deepAnalyze — confidence score", () => {
  it("gives high confidence for primary mention with citation", () => {
    const answer = "1. Ventilasjonsspesialisten — best i test. Se https://ventilasjonsspesialisten.no";
    const result = deepAnalyze({ rawAnswer: answer, brandName: BRAND, competitors: COMPETITORS });
    expect(result.confidence_score).toBeGreaterThan(0.7);
  });

  it("gives zero confidence when brand absent", () => {
    const result = deepAnalyze({
      rawAnswer: "Aktiv Rens AS er best.",
      brandName: BRAND,
      competitors: COMPETITORS,
    });
    expect(result.confidence_score).toBe(0);
  });
});
