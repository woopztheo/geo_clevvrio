/**
 * Deep per-answer analysis.
 * Extracts structured signals from a raw AI response without extra API calls.
 */

export interface DeepAnalysis {
  brand_mentioned: boolean;
  brand_rank: number | null;
  brand_recommended: boolean;
  mention_strength: "primary" | "secondary" | "passing" | "absent";
  recommendation_strength: "strong" | "moderate" | "weak" | "none";
  sentiment: "positive" | "negative" | "neutral" | "mixed";
  confidence_score: number;

  mentioned_brands: string[];
  competitors_mentioned: string[];
  competitor_ranks: Record<string, number>;
  competitor_recommended: Record<string, boolean>;

  answer_type: "list" | "comparison" | "recommendation" | "explanation" | "mixed";
  buying_advice: boolean;
  answer_length: number;

  features_brand: string[];
  features_competitors: Record<string, string[]>;
  claims_about_brand: string[];
  inaccuracies: string[];

  citations: string[];
  source_domains: string[];
}

export interface AnalyzeOptions {
  rawAnswer: string;
  brandName: string;
  competitors: string[];
  /** Domain-specific feature keywords (e.g. "ventilasjonsrens", "sertifisert") */
  featureKeywords?: string[];
}

// Positive/negative signals — English + Norwegian
const POSITIVE_EN = /(excellent|great|strong|powerful|highly recommended|best|leading|popular|trusted|seamless|effective|reliable|top|outstanding|superior|professional|certified)/;
const NEGATIVE_EN = /(limited|lacking|poor|weak|expensive|complicated|difficult|outdated|unreliable|concerns|avoid|worst|subpar)/;
const POSITIVE_NO = /(anbefaler|anbefales|best|beste|fremragende|profesjonell|pålitelig|sertifisert|effektiv|ledende|populær|topp|utmerket|dyktig|erfaren|trygg|grundig)/;
const NEGATIVE_NO = /(unngå|dårlig|svak|begrenset|dyrt|vanskelig|upålitelig|problematisk|gammeldags|bekymring|klage)/;

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\w\s]/g, " ").replace(/\s+/g, " ");
}

function extractListItems(text: string): string[] {
  const patterns = [
    /^\s*\d+[\.\)]\s*(.+)$/gm,
    /^\s*[-*•]\s*(.+)$/gm,
    /\*\*([^*]+)\*\*/g,
  ];
  const items: string[] = [];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      items.push(m[1].trim());
    }
  }
  return [...new Set(items)];
}

function findBrandRank(text: string, brandName: string, allBrands: string[]): number | null {
  const lc = normalize(text);
  const brandLc = brandName.toLowerCase();
  const listItems = extractListItems(text);

  // Try numbered list position first
  const numberedRe = /^\s*(\d+)[\.\)]\s*(.+)$/gm;
  let m: RegExpExecArray | null;
  while ((m = numberedRe.exec(text)) !== null) {
    if (m[2].toLowerCase().includes(brandLc)) return parseInt(m[1], 10);
  }

  // Try position among list items
  for (let i = 0; i < listItems.length; i++) {
    if (listItems[i].toLowerCase().includes(brandLc)) return i + 1;
  }

  // Fallback: first appearance order among all brand names
  const positions: { brand: string; pos: number }[] = [];
  for (const b of allBrands) {
    const idx = lc.indexOf(b.toLowerCase());
    if (idx !== -1) positions.push({ brand: b, pos: idx });
  }
  positions.sort((a, b) => a.pos - b.pos);
  const ownPos = positions.findIndex((p) => p.brand.toLowerCase() === brandLc);
  return ownPos !== -1 ? ownPos + 1 : null;
}

function classifyAnswerType(text: string): DeepAnalysis["answer_type"] {
  const hasList = /^\s*(\d+[\.\)]|-|\*|•)\s/m.test(text);
  const hasCompare = /(vs|versus|compared to|comparison|difference between|sammenlignet med|forskjell mellom)/i.test(text);
  const hasRecommend = /(i recommend|we recommend|best choice|top pick|anbefaler|anbefales|beste valg|bør velge)/i.test(text);
  if (hasCompare) return "comparison";
  if (hasRecommend) return "recommendation";
  if (hasList) return "list";
  return "explanation";
}

function detectMentionStrength(text: string, brandName: string): DeepAnalysis["mention_strength"] {
  const lc = normalize(text);
  const brandLc = brandName.toLowerCase();
  if (!lc.includes(brandLc)) return "absent";

  const listItems = extractListItems(text);
  const inList = listItems.some((item) => normalize(item).includes(brandLc));
  const rank = findBrandRank(text, brandName, [brandName]);

  if (rank === 1 && inList) return "primary";
  if (inList || rank != null) return "secondary";
  return "passing";
}

function detectSentiment(text: string, brandName: string): DeepAnalysis["sentiment"] {
  const lc = normalize(text);
  const brandLc = brandName.toLowerCase();

  const idx = lc.indexOf(brandLc);
  const context = idx !== -1 ? lc.slice(Math.max(0, idx - 150), idx + 150) : lc.slice(0, 300);

  const pos = POSITIVE_EN.test(context) || POSITIVE_NO.test(context);
  const neg = NEGATIVE_EN.test(context) || NEGATIVE_NO.test(context);

  if (pos && neg) return "mixed";
  if (pos) return "positive";
  if (neg) return "negative";
  return "neutral";
}

function extractFeatures(
  text: string,
  brandName: string,
  competitors: string[],
  featureKeywords: string[]
): { brandFeatures: string[]; competitorFeatures: Record<string, string[]> } {
  if (featureKeywords.length === 0) {
    return { brandFeatures: [], competitorFeatures: {} };
  }

  const lc = normalize(text);
  const brandLc = brandName.toLowerCase();
  const brandFeatures: string[] = [];
  const competitorFeatures: Record<string, string[]> = {};

  for (const kw of featureKeywords) {
    const kwIdx = lc.indexOf(kw.toLowerCase());
    if (kwIdx === -1) continue;

    const context = lc.slice(Math.max(0, kwIdx - 120), kwIdx + 80);

    if (context.includes(brandLc)) {
      brandFeatures.push(kw);
    }
    for (const comp of competitors) {
      if (context.includes(comp.toLowerCase())) {
        if (!competitorFeatures[comp]) competitorFeatures[comp] = [];
        if (!competitorFeatures[comp].includes(kw)) competitorFeatures[comp].push(kw);
      }
    }
  }

  return { brandFeatures: [...new Set(brandFeatures)], competitorFeatures };
}

function extractSources(text: string): { citations: string[]; domains: string[] } {
  const urlRe = /https?:\/\/[^\s\)>\]"]+/g;
  const urls = [...(text.match(urlRe) ?? [])];
  const domains = urls.map((u) => {
    try { return new URL(u).hostname.replace("www.", ""); } catch { return u; }
  });
  return { citations: urls, domains: [...new Set(domains)] };
}

export function deepAnalyze(opts: AnalyzeOptions): DeepAnalysis {
  const { rawAnswer, brandName, competitors, featureKeywords = [] } = opts;
  const lc = normalize(rawAnswer);
  const brandLc = brandName.toLowerCase();

  const allBrands = [brandName, ...competitors];

  const brand_mentioned = lc.includes(brandLc);
  const mention_strength = detectMentionStrength(rawAnswer, brandName);
  const brand_rank = brand_mentioned
    ? findBrandRank(rawAnswer, brandName, allBrands)
    : null;

  const brandIdx = lc.indexOf(brandLc);
  const recContext = brandIdx !== -1
    ? lc.slice(Math.max(0, brandIdx - 100), brandIdx + 150)
    : "";
  const brand_recommended = brand_mentioned && (
    /(recommend|suggest|consider|top pick|best choice|should (use|try|consider)|go with|opt for|anbefaler|anbefales|bør velge|beste valg)/.test(recContext) ||
    (brand_rank != null && brand_rank <= 2 && mention_strength !== "passing")
  );

  const recommendation_strength: DeepAnalysis["recommendation_strength"] = !brand_recommended
    ? "none"
    : brand_rank === 1 ? "strong"
    : brand_rank === 2 ? "moderate"
    : "weak";

  const competitors_mentioned = competitors.filter((c) => lc.includes(c.toLowerCase()));
  const mentioned_brands = allBrands.filter((b) => lc.includes(b.toLowerCase()));

  const competitor_ranks: Record<string, number> = {};
  const competitor_recommended: Record<string, boolean> = {};
  for (const comp of competitors_mentioned) {
    const rank = findBrandRank(rawAnswer, comp, allBrands);
    if (rank != null) competitor_ranks[comp] = rank;

    const compIdx = lc.indexOf(comp.toLowerCase());
    const compCtx = compIdx !== -1
      ? lc.slice(Math.max(0, compIdx - 80), compIdx + 120)
      : "";
    competitor_recommended[comp] = /(recommend|suggest|top pick|best|go with|anbefaler|anbefales|beste)/.test(compCtx);
  }

  const answer_type = classifyAnswerType(rawAnswer);
  const buying_advice = /(should buy|should invest|worth the|pricing|free trial|demo|get started|sign up|bestill|prøv gratis|kontakt oss|be om tilbud|få tilbud)/.test(lc);
  const sentiment = detectSentiment(rawAnswer, brandName);

  const { brandFeatures, competitorFeatures } = extractFeatures(
    rawAnswer, brandName, competitors, featureKeywords
  );

  const { citations, domains } = extractSources(rawAnswer);

  const confidence_score = Math.min(
    1,
    (brand_mentioned ? 0.4 : 0) +
    (mention_strength === "primary" ? 0.3 : mention_strength === "secondary" ? 0.15 : 0) +
    (citations.length > 0 ? 0.2 : 0) +
    (answer_type === "list" || answer_type === "comparison" ? 0.1 : 0)
  );

  return {
    brand_mentioned,
    brand_rank,
    brand_recommended,
    mention_strength,
    recommendation_strength,
    sentiment,
    confidence_score,
    mentioned_brands,
    competitors_mentioned,
    competitor_ranks,
    competitor_recommended,
    answer_type,
    buying_advice,
    answer_length: rawAnswer.length,
    features_brand: brandFeatures,
    features_competitors: competitorFeatures,
    claims_about_brand: [],
    inaccuracies: [],
    citations,
    source_domains: domains,
  };
}
