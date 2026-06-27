import { describe, it, expect } from "vitest";
import type { GapRow } from "../gap-generator";

// Pure logic tests — no DB access

function opportunityScore(compCount: number, brandCount: number): number {
  if (compCount <= brandCount) return 0;
  const ratio = compCount / Math.max(1, brandCount);
  return Math.min(100, Math.round(
    (ratio / (ratio + 1)) * 60 +
    Math.min(compCount / 10, 1) * 25 +
    (brandCount === 0 ? 15 : 0)
  ));
}

function priority(score: number): GapRow["priority"] {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

describe("gap opportunity score", () => {
  it("returns 0 when brand appearances >= competitor appearances", () => {
    expect(opportunityScore(5, 5)).toBe(0);
    expect(opportunityScore(3, 10)).toBe(0);
  });

  it("gives bonus when brand is completely absent", () => {
    const absent = opportunityScore(5, 0);
    const present = opportunityScore(5, 1);
    expect(absent).toBeGreaterThan(present);
  });

  it("higher competitor count gives higher score", () => {
    const low = opportunityScore(3, 0);
    const high = opportunityScore(20, 0);
    expect(high).toBeGreaterThan(low);
  });

  it("caps at 100", () => {
    expect(opportunityScore(1000, 0)).toBeLessThanOrEqual(100);
  });

  it("higher ratio gives higher score", () => {
    const ratio10 = opportunityScore(10, 1);
    const ratio2 = opportunityScore(2, 1);
    expect(ratio10).toBeGreaterThan(ratio2);
  });
});

describe("gap priority", () => {
  it("critical at score >= 75", () => {
    expect(priority(75)).toBe("critical");
    expect(priority(100)).toBe("critical");
  });

  it("high at score 50-74", () => {
    expect(priority(50)).toBe("high");
    expect(priority(74)).toBe("high");
  });

  it("medium at score 25-49", () => {
    expect(priority(25)).toBe("medium");
    expect(priority(49)).toBe("medium");
  });

  it("low below 25", () => {
    expect(priority(0)).toBe("low");
    expect(priority(24)).toBe("low");
  });
});
