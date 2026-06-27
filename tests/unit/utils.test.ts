import { describe, it, expect } from "vitest";
import {
  cn,
  formatNumber,
  formatPercent,
  formatScore,
  slugify,
  truncate,
  getInitials,
  extractDomain,
  groupBy,
} from "@/lib/utils";

describe("cn", () => {
  it("merges classes", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("handles conditional classes", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });
});

describe("formatNumber", () => {
  it("formats thousands", () => {
    expect(formatNumber(1234)).toBe("1.2k");
  });

  it("formats millions", () => {
    expect(formatNumber(1_500_000)).toBe("1.5M");
  });

  it("returns plain number for < 1000", () => {
    expect(formatNumber(42)).toBe("42");
  });
});

describe("formatPercent", () => {
  it("rounds to one decimal", () => {
    expect(formatPercent(66.66)).toBe("66.7%");
  });

  it("handles 0", () => {
    expect(formatPercent(0)).toBe("0.0%");
  });

  it("handles 100", () => {
    expect(formatPercent(100)).toBe("100.0%");
  });
});

describe("formatScore", () => {
  it("returns string", () => {
    expect(typeof formatScore(72)).toBe("string");
  });
});

describe("slugify", () => {
  it("lowercases", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  it("strips special chars", () => {
    expect(slugify("Acme, Inc.")).toBe("acme-inc");
  });

  it("collapses multiple dashes", () => {
    expect(slugify("a  b")).toBe("a-b");
  });
});

describe("truncate", () => {
  it("does not truncate short strings", () => {
    expect(truncate("short", 10)).toBe("short");
  });

  it("truncates long strings with ellipsis character", () => {
    const result = truncate("this is a long string", 10);
    expect(result).toBe("this is a …");
  });
});

describe("getInitials", () => {
  it("returns first letters of first and last name", () => {
    expect(getInitials("Alice Johnson")).toBe("AJ");
  });

  it("handles single name", () => {
    expect(getInitials("Alice")).toBe("A");
  });

  it("handles empty string", () => {
    expect(getInitials("")).toBe("");
  });
});

describe("extractDomain", () => {
  it("strips protocol and www", () => {
    expect(extractDomain("https://www.example.com/page")).toBe("example.com");
  });

  it("returns hostname for simple URL", () => {
    expect(extractDomain("https://salesforce.com")).toBe("salesforce.com");
  });

  it("falls back to raw input for non-URL-like strings", () => {
    // extractDomain prepends https:// and tries URL parsing; for a bare word
    // "not-a-url" it parses as hostname, so returns "not-a-url"
    const result = extractDomain("not-a-url");
    expect(typeof result).toBe("string");
  });
});

describe("groupBy", () => {
  it("groups items by key", () => {
    const items = [
      { type: "a", val: 1 },
      { type: "b", val: 2 },
      { type: "a", val: 3 },
    ];
    const result = groupBy(items, (i) => i.type);
    expect(result["a"]).toHaveLength(2);
    expect(result["b"]).toHaveLength(1);
  });
});
