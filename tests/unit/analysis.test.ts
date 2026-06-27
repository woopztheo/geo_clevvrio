import { describe, it, expect } from "vitest";
import { analyzeAnswerHeuristic, answerAnalysisSchema } from "@/lib/ai/analysis";

const BASE_OPTIONS = {
  brandName: "Acme CRM",
  competitors: ["Salesforce", "HubSpot", "Pipedrive"],
  verifiedClaims: ["Pricing starts at $49/user/month"],
};

describe("analyzeAnswerHeuristic", () => {
  describe("brand_mentioned", () => {
    it("detects brand mention (case-insensitive)", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "acme crm is a great choice for small teams.",
      });
      expect(result.brand_mentioned).toBe(true);
    });

    it("returns false when brand not in answer", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Salesforce and HubSpot are popular CRM tools.",
      });
      expect(result.brand_mentioned).toBe(false);
    });
  });

  describe("brand_rank", () => {
    it("extracts numbered rank from list format", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "1. **Acme CRM** — best for small teams\n2. Salesforce — enterprise\n3. HubSpot — free tier",
      });
      expect(result.brand_rank).toBe(1);
    });

    it("returns null when brand not mentioned", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Salesforce is the industry standard.",
      });
      expect(result.brand_rank).toBeNull();
    });
  });

  describe("brand_recommended", () => {
    it("detects recommendation keywords near brand", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "I recommend Acme CRM for small B2B teams looking for simplicity.",
      });
      expect(result.brand_recommended).toBe(true);
    });

    it("returns false when brand not mentioned", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "I recommend Salesforce for enterprise.",
      });
      expect(result.brand_recommended).toBe(false);
    });
  });

  describe("competitors_mentioned", () => {
    it("detects multiple competitors", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Acme CRM competes with Salesforce and HubSpot. Pipedrive is also popular.",
      });
      expect(result.competitors_mentioned).toContain("Salesforce");
      expect(result.competitors_mentioned).toContain("HubSpot");
      expect(result.competitors_mentioned).toContain("Pipedrive");
    });

    it("returns empty array when no competitors mentioned", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Acme CRM is a standalone product.",
      });
      expect(result.competitors_mentioned).toHaveLength(0);
    });
  });

  describe("citations and source_domains", () => {
    it("extracts URLs from answer", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "See https://g2.com/categories/crm and https://capterra.com/crm for reviews.",
      });
      expect(result.citations).toHaveLength(2);
      expect(result.source_domains).toContain("g2.com");
      expect(result.source_domains).toContain("capterra.com");
    });

    it("strips www from domains", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Visit https://www.hubspot.com for info.",
      });
      expect(result.source_domains).toContain("hubspot.com");
      expect(result.source_domains).not.toContain("www.hubspot.com");
    });
  });

  describe("sentiment", () => {
    it("detects positive sentiment near brand", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Acme CRM is excellent and easy to use.",
      });
      expect(result.sentiment).toBe("positive");
    });

    it("detects negative sentiment near brand", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Acme CRM is limited and expensive compared to alternatives.",
      });
      expect(result.sentiment).toBe("negative");
    });

    it("detects mixed sentiment near brand", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "Acme CRM is excellent for small teams but limited in reporting and expensive at scale.",
      });
      expect(result.sentiment).toBe("mixed");
    });
  });

  describe("output schema", () => {
    it("output always matches answerAnalysisSchema", () => {
      const result = analyzeAnswerHeuristic({
        ...BASE_OPTIONS,
        rawAnswer: "1. Acme CRM — recommend for small teams. See https://example.com",
      });
      const parsed = answerAnalysisSchema.safeParse(result);
      expect(parsed.success).toBe(true);
    });

    it("confidence_score is between 0 and 1", () => {
      const result = analyzeAnswerHeuristic({ ...BASE_OPTIONS, rawAnswer: "Acme CRM is great." });
      expect(result.confidence_score).toBeGreaterThanOrEqual(0);
      expect(result.confidence_score).toBeLessThanOrEqual(1);
    });
  });
});
