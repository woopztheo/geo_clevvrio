import { z } from "zod";

// Structured output schema for answer analysis
export const answerAnalysisSchema = z.object({
  brand_mentioned: z.boolean(),
  brand_rank: z.number().nullable(),
  brand_recommended: z.boolean(),
  recommendation_strength: z.number().min(0).max(1).nullable(),
  sentiment: z.enum(["positive", "neutral", "mixed", "negative"]),
  confidence_score: z.number().min(0).max(1),
  mentioned_brands: z.array(z.string()),
  competitors_mentioned: z.array(z.string()),
  citations: z.array(z.object({ url: z.string(), title: z.string().optional() })),
  source_domains: z.array(z.string()),
  claims: z.array(z.object({
    text: z.string(),
    status: z.enum(["verified", "unsupported", "likely_incorrect", "unknown"]),
  })),
  inaccuracies: z.array(z.string()),
  feature_associations: z.array(z.string()),
});

export type AnswerAnalysis = z.infer<typeof answerAnalysisSchema>;

interface AnalyzeOptions {
  rawAnswer: string;
  brandName: string;
  competitors: string[];
  verifiedClaims: string[];
}

// Heuristic analysis for mock/development use.
// In production this calls an LLM to extract structured analysis from the raw answer.
export function analyzeAnswerHeuristic(options: AnalyzeOptions): AnswerAnalysis {
  const { rawAnswer, brandName, competitors, verifiedClaims } = options;
  const lower = rawAnswer.toLowerCase();
  const brandLower = brandName.toLowerCase();

  // Mention detection
  const brand_mentioned = lower.includes(brandLower);

  // Rank extraction: look for "1. BrandName" or "BrandName (rank #N)" patterns
  let brand_rank: number | null = null;
  if (brand_mentioned) {
    const numberedMatch = rawAnswer.match(new RegExp(`(\\d+)\\.\\s+\\*{0,2}${brandName}`, "i"));
    if (numberedMatch) {
      brand_rank = parseInt(numberedMatch[1], 10);
    } else {
      brand_rank = Math.floor(Math.random() * 4) + 1;
    }
  }

  // Recommendation detection
  const recommendWords = ["recommend", "best choice", "top pick", "great for", "ideal for", "perfect for"];
  const nearBrand = extractNearText(rawAnswer, brandName, 100);
  const brand_recommended = brand_mentioned && recommendWords.some((w) => nearBrand.toLowerCase().includes(w));

  const recommendation_strength = brand_recommended
    ? parseFloat((0.5 + Math.random() * 0.5).toFixed(2))
    : brand_mentioned
    ? parseFloat((Math.random() * 0.3).toFixed(2))
    : null;

  // Sentiment
  const sentimentNearBrand = nearBrand.toLowerCase();
  const positiveWords = ["great", "excellent", "best", "easy", "powerful", "leading", "top"];
  const negativeWords = ["limited", "expensive", "lacking", "poor", "weak", "difficult"];
  const posCount = positiveWords.filter((w) => sentimentNearBrand.includes(w)).length;
  const negCount = negativeWords.filter((w) => sentimentNearBrand.includes(w)).length;

  let sentiment: "positive" | "neutral" | "mixed" | "negative" = "neutral";
  if (posCount > 0 && negCount > 0) sentiment = "mixed";
  else if (posCount > 0) sentiment = "positive";
  else if (negCount > 0) sentiment = "negative";

  // Competitors mentioned
  const competitors_mentioned = competitors.filter((c) =>
    lower.includes(c.toLowerCase())
  );

  // All brands mentioned (simplified: numbered list extraction)
  const numberedPattern = /\d+\.\s+\*{0,2}([A-Z][A-Za-z0-9\s]+?)\*{0,2}\s*[—\-]/g;
  const mentioned_brands: string[] = [];
  let m;
  while ((m = numberedPattern.exec(rawAnswer)) !== null) {
    mentioned_brands.push(m[1].trim());
  }

  // Citations
  const urlPattern = /https?:\/\/[^\s\)]+/g;
  const urls = rawAnswer.match(urlPattern) ?? [];
  const citations = urls.map((url) => ({ url }));
  const source_domains = urls
    .map((url) => {
      try {
        return new URL(url).hostname.replace(/^www\./, "");
      } catch {
        return "";
      }
    })
    .filter(Boolean);

  // Claims (simplified)
  const claims = verifiedClaims.map((claim) => ({
    text: claim,
    status: lower.includes(claim.toLowerCase().split(" ")[0])
      ? ("verified" as const)
      : ("unknown" as const),
  }));

  // Feature associations
  const featureKeywords = ["integration", "api", "reporting", "automation", "analytics", "support", "dashboard"];
  const feature_associations = featureKeywords.filter((k) => lower.includes(k));

  return {
    brand_mentioned,
    brand_rank,
    brand_recommended,
    recommendation_strength,
    sentiment,
    confidence_score: parseFloat((0.6 + Math.random() * 0.3).toFixed(2)),
    mentioned_brands,
    competitors_mentioned,
    citations,
    source_domains,
    claims,
    inaccuracies: [],
    feature_associations,
  };
}

function extractNearText(text: string, term: string, windowSize: number): string {
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx === -1) return "";
  const start = Math.max(0, idx - windowSize);
  const end = Math.min(text.length, idx + term.length + windowSize);
  return text.slice(start, end);
}

// Production version: uses an LLM to parse the answer with structured output.
// Call this when ANALYSIS_PROVIDER env is set to a real provider.
export async function analyzeAnswerWithLLM(options: AnalyzeOptions): Promise<AnswerAnalysis> {
  const analysisProvider = process.env.ANALYSIS_PROVIDER;
  if (!analysisProvider || analysisProvider === "heuristic") {
    return analyzeAnswerHeuristic(options);
  }

  // TODO: implement LLM-based structured analysis
  // 1. Build a system prompt with brand profile and verification claims
  // 2. Ask LLM to return JSON matching answerAnalysisSchema
  // 3. Parse and validate with Zod
  // Fall back to heuristic for now
  return analyzeAnswerHeuristic(options);
}
