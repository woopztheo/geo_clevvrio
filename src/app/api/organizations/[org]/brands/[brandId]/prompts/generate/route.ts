import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { prompts, brands, competitors } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

interface GeneratedPrompt {
  text: string;
  intent: string;
  priority: number;
  languageCode?: string;
  brandAgnostic?: boolean;
  funnelStage?: string;
  googleSearchStyle?: boolean;
  commercialIntent?: number;
}

// ─── Website crawler ──────────────────────────────────────────────────────────

async function crawlWebsite(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; clevvr-bot/1.0)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return "";
    const html = await res.text();
    // Strip tags, collapse whitespace, keep meaningful content
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s{2,}/g, " ")
      .trim();
    return text.slice(0, 6000);
  } catch {
    return "";
  }
}

// ─── OpenRouter call ──────────────────────────────────────────────────────────

async function callOpenRouter(system: string, user: string): Promise<GeneratedPrompt[]> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      "X-Title": "clevvr.io",
    },
    body: JSON.stringify({
      model: "openai/gpt-4o",
      max_tokens: 3000,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    console.error("[OpenRouter generate]", data.error ?? res.status);
    return [];
  }

  const raw = data.choices?.[0]?.message?.content ?? "[]";
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    return JSON.parse(match[0]);
  } catch {
    return [];
  }
}

// ─── Prompt generation ────────────────────────────────────────────────────────

async function generatePrompts(
  brand: { name: string; websiteUrl: string; description: string | null; primaryCategory: string | null },
  competitorNames: string[],
  websiteContent: string,
  count = 35,
): Promise<GeneratedPrompt[]> {
  const system = `You generate AI search prompts for brand visibility tracking.

CRITICAL PRIORITY: Most prompts must be brand-agnostic. The key metric is "does the brand appear when the user did NOT ask for it by name?" That is more valuable than branded queries.

Your job: write the exact phrases real buyers type into ChatGPT, Claude, Gemini, Perplexity, or Google when they have a problem to solve — before they know which brand to use.

Rules:
- At least 75% of prompts must NOT mention the brand by name
- Every prompt must be a real human question, not a category label or marketing phrase
- Think from the buyer's pain, not from the vendor's product description
- Cover the full buying journey: pain-aware → category-aware → vendor-aware → procurement
- Include industry-specific verticals the company serves
- Include geographic prompts if the company has a clear market
- Role-based prompts: simulate the actual job title making the buying decision
- "Shortlist" and "compare" prompts are extremely valuable — AI engines produce vendor lists for these
- Include Google-search-style short queries (3-6 words) — these are different from conversational AI prompts
- Adjacent/near-category prompts catch buyers before they know the category name
- Return ONLY a JSON array, no explanation`;

  const distNote = count <= 10
    ? `Keep them varied: mix discovery, problem-based, and comparison prompts. At least ${Math.ceil(count * 0.75)} must be brand-agnostic.`
    : `Distribution (mandatory):
- 8 brand-agnostic discovery prompts — "best X for Y", "recommend X platform for Z" (no brand name)
- 6 problem-aware prompts — "how can I...", "how do I reduce...", "what helps with..." (no brand name)
- 5 category/comparison prompts — "compare X vendors", "best alternatives to [competitor]" (competitor OK, not own brand)
- 4 industry/vertical-specific (specific sectors the brand serves, no brand name)
- 4 role-based buyer prompts (simulate job title making the buying decision, no brand name)
- 4 shortlist/RFP prompts — "give me a shortlist of...", "which vendors should I evaluate for..." (no brand name)
- 3 Google-search-style short queries (3-6 words, no brand name)
- 1 local/geographic prompt
- The remaining (up to ${count}): brand-specific prompts that DO mention the brand — only at the end`;

  const user = `Brand: ${brand.name}
Website: ${brand.websiteUrl}
Category: ${brand.primaryCategory ?? "not specified"}
Description: ${brand.description ?? "not specified"}
Known competitors: ${competitorNames.length ? competitorNames.join(", ") : "not specified"}

Website content (scraped):
---
${websiteContent || "Could not crawl website — use brand name and category to infer"}
---

Generate ${count} high-quality AI search tracking prompts.

Return a JSON array where each object has:
- "text": the exact prompt string (real question or short query)
- "intent": one of: discovery, problem_based, category, comparison, alternatives, feature_specific, buyer_intent, product_recommendation, integration, local_market, pricing_value
- "priority": 1–5 (5 = most likely to produce vendor mentions)
- "languageCode": "en" for English, "no" for Norwegian, etc.
- "brandAgnostic": true if the prompt does NOT mention the brand name, false if it does
- "funnelStage": "awareness" | "consideration" | "decision" | "post-purchase"
- "googleSearchStyle": true if this is a short Google-style keyword query (not conversational)
- "commercialIntent": 1–5 (5 = buyer clearly ready to purchase or evaluate vendors)

${distNote}`;

  return callOpenRouter(system, user);
}

// ─── Valid intent enum values + normaliser ────────────────────────────────────

const VALID_INTENTS = new Set([
  "discovery", "category", "problem_based", "comparison", "alternatives",
  "brand_specific", "feature_specific", "product_recommendation",
  "pricing_value", "integration", "local_market", "buyer_intent",
]);

const INTENT_MAP: Record<string, string> = {
  industry_vertical: "category",
  industry_specific: "category",
  vertical: "category",
  role_based: "buyer_intent",
  persona: "buyer_intent",
  shortlist: "product_recommendation",
  rfp: "buyer_intent",
  procurement: "buyer_intent",
  adjacent: "discovery",
  geographic: "local_market",
  norwegian: "local_market",
  nordic: "local_market",
};

function normaliseIntent(raw: string): string {
  const lower = raw.toLowerCase().replace(/[^a-z_]/g, "_");
  if (VALID_INTENTS.has(lower)) return lower;
  return INTENT_MAP[lower] ?? "discovery";
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId, "member");

    const url = new URL(req.url);
    const count = Math.min(50, Math.max(1, parseInt(url.searchParams.get("count") ?? "35", 10)));

    const brand = await db.query.brands.findFirst({
      where: eq(brands.id, brandId),
      with: {
        profile: true,
        competitors: { where: eq(competitors.active, true) },
      },
    });

    if (!brand) {
      return NextResponse.json({ error: { message: "Brand not found" } }, { status: 404 });
    }

    // Crawl the actual website
    const websiteContent = await crawlWebsite(brand.websiteUrl);

    const competitorNames = brand.competitors.map((c) => c.name);

    const generated = await generatePrompts(brand, competitorNames, websiteContent, count);

    if (generated.length === 0) {
      return NextResponse.json({ error: { message: "Could not generate prompts — check OpenRouter API key" } }, { status: 500 });
    }

    const nextRunAt = new Date(Date.now() + 2 * 60 * 1000);

    const inserted = await db.insert(prompts).values(
      generated.map((p) => ({
        brandId,
        text: p.text,
        languageCode: p.languageCode ?? brand.defaultLanguage,
        intentType: normaliseIntent(p.intent) as any,
        createdBy: "ai" as const,
        active: true,
        scheduleFrequency: "weekly" as const,
        priority: p.priority ?? 3,
        brandAgnostic: p.brandAgnostic !== false,
        funnelStage: p.funnelStage ?? null,
        googleSearchStyle: p.googleSearchStyle === true,
        commercialIntent: p.commercialIntent ?? 3,
        nextRunAt,
      }))
    ).returning();

    return NextResponse.json({ data: inserted, generated: inserted.length }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    console.error("[POST prompts/generate]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
