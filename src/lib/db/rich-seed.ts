/**
 * Rich seed script — creates realistic 30-day analytics data for Acme CRM.
 * Run: npx tsx src/lib/db/rich-seed.ts
 *
 * Creates: evaluation batches, prompt runs, answer analyses, source entities,
 * source appearances, visibility snapshots, competitor snapshots, gap records,
 * competitor candidates, visibility events, google_ai_scans.
 */

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import {
  organizations, users, organizationMembers, brands, brandProfiles,
  competitors, prompts, aiProviders, recommendations, visibilitySnapshots,
  evaluationBatches, promptRuns, answerAnalyses, sourceEntities,
  sourceAppearances, promptModelAggregates, competitorCandidates,
  visibilityEvents, googleAiScans, batchInsights,
} from "./schema";
import { eq, and } from "drizzle-orm";

const client = postgres(process.env.DATABASE_URL!, { ssl: "require" });
const db = drizzle(client, { schema });

// ─── Helpers ──────────────────────────────────────────────────────────────────

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const hoursAgo = (n: number) => new Date(Date.now() - n * 60 * 60 * 1000);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const jitter = (base: number, range: number) => clamp(base + (Math.random() - 0.5) * range, 0, 1);

// ─── Brand + competitor visibility data ───────────────────────────────────────

const MODELS = [
  { providerKey: "openai", modelId: "openai/gpt-4o", name: "GPT-4o", mentionBias: 0.10, rankBias: -0.3 },
  { providerKey: "anthropic", modelId: "anthropic/claude-opus-4", name: "Claude Opus 4", mentionBias: 0.03, rankBias: -0.1 },
  { providerKey: "gemini", modelId: "google/gemini-2.5-pro", name: "Gemini 2.5 Pro", mentionBias: -0.05, rankBias: 0.2 },
];

const COMPETITOR_PARAMS: Record<string, { base: number; sov: number; avgRank: number; recRate: number }> = {
  "Salesforce":    { base: 0.88, sov: 0.31, avgRank: 1.6, recRate: 0.74 },
  "HubSpot CRM":   { base: 0.78, sov: 0.25, avgRank: 1.9, recRate: 0.62 },
  "Pipedrive":     { base: 0.65, sov: 0.17, avgRank: 2.8, recRate: 0.48 },
  "Zoho CRM":      { base: 0.52, sov: 0.11, avgRank: 3.4, recRate: 0.38 },
  "Monday.com":    { base: 0.44, sov: 0.08, avgRank: 4.1, recRate: 0.29 },
};

const SOURCE_DOMAINS = [
  { domain: "salesforce.com",       type: "competitor_domain", brandP: 0.1, compP: 0.8 },
  { domain: "hubspot.com",          type: "competitor_domain", brandP: 0.1, compP: 0.7 },
  { domain: "pipedrive.com",        type: "competitor_domain", brandP: 0.05, compP: 0.55 },
  { domain: "g2.com",               type: "review_site",       brandP: 0.55, compP: 0.75 },
  { domain: "capterra.com",         type: "review_site",       brandP: 0.45, compP: 0.68 },
  { domain: "reddit.com",           type: "ugc_community",     brandP: 0.18, compP: 0.62 },
  { domain: "forbes.com",           type: "news_media",        brandP: 0.25, compP: 0.45 },
  { domain: "techcrunch.com",       type: "news_media",        brandP: 0.22, compP: 0.38 },
  { domain: "trustpilot.com",       type: "review_site",       brandP: 0.38, compP: 0.52 },
  { domain: "softwareadvice.com",   type: "marketplace_directory", brandP: 0.42, compP: 0.60 },
  { domain: "getapp.com",           type: "marketplace_directory", brandP: 0.35, compP: 0.58 },
  { domain: "acme-crm.example.com", type: "own_domain",        brandP: 0.88, compP: 0.02 },
];

// ─── Main seed function ───────────────────────────────────────────────────────

async function seed() {
  console.log("Starting rich seed…");

  // ── 1. AI providers ──────────────────────────────────────────────────────────
  await db.insert(aiProviders).values([
    { name: "Mock Provider",      providerKey: "mock",       active: true,  defaultModel: "mock-v1",               rateLimit: 100 },
    { name: "OpenAI",             providerKey: "openai",     active: true,  defaultModel: "gpt-4o",                rateLimit: 60  },
    { name: "Anthropic Claude",   providerKey: "anthropic",  active: true,  defaultModel: "claude-opus-4",         rateLimit: 60  },
    { name: "Google Gemini",      providerKey: "gemini",     active: true,  defaultModel: "gemini-2.5-pro",        rateLimit: 60  },
    { name: "Perplexity",         providerKey: "perplexity", active: false, defaultModel: "sonar-pro",             rateLimit: 30  },
    { name: "xAI",                providerKey: "xai",        active: false, defaultModel: "grok-3",                rateLimit: 30  },
    { name: "Meta",               providerKey: "meta",       active: false, defaultModel: "llama-3.3-70b-instruct",rateLimit: 30  },
  ]).onConflictDoNothing();

  const providers = await db.query.aiProviders.findMany();
  const providerMap = Object.fromEntries(providers.map((p) => [p.providerKey, p.id]));

  // ── 2. Organization + user ────────────────────────────────────────────────────
  const [org] = await db.insert(organizations).values({
    name: "Demo Company",
    slug: "demo",
    plan: "growth",
    promptRunsLimit: 5000,
    brandsLimit: 5,
    competitorsLimit: 20,
    seatsLimit: 10,
  }).returning().onConflictDoNothing();

  // If org already exists, fetch it
  const orgRow = org ?? await db.query.organizations.findFirst({ where: eq(organizations.slug, "demo") });
  if (!orgRow) throw new Error("Could not find or create demo org");

  const [user] = await db.insert(users).values({
    supabaseUserId: "00000000-0000-0000-0000-000000000001",
    email: "demo@clevvr.io",
    name: "Demo User",
  }).returning().onConflictDoNothing();

  const userRow = user ?? await db.query.users.findFirst({ where: eq(users.email, "demo@clevvr.io") });

  if (userRow) {
    await db.insert(organizationMembers).values({
      organizationId: orgRow.id,
      userId: userRow.id,
      role: "owner",
    }).onConflictDoNothing();
  }

  // ── 3. Brand ──────────────────────────────────────────────────────────────────
  const [brand] = await db.insert(brands).values({
    organizationId: orgRow.id,
    name: "Acme CRM",
    websiteUrl: "https://acme-crm.example.com",
    description: "Acme CRM is a modern B2B customer relationship management platform for small to mid-size businesses.",
    primaryCategory: "CRM Software",
    defaultLanguage: "en",
    defaultLocation: "United States",
  }).returning().onConflictDoNothing();

  const brandRow = brand ?? await db.query.brands.findFirst({
    where: and(eq(brands.organizationId, orgRow.id), eq(brands.name, "Acme CRM")),
  });
  if (!brandRow) throw new Error("Could not find or create demo brand");

  await db.insert(brandProfiles).values({
    brandId: brandRow.id,
    crawlStatus: "done",
    crawlSummary: "Acme CRM is a cloud-based CRM solution targeting SMBs in the B2B space. Key features include contact management, pipeline tracking, email integration, and reporting. Strong on ease of use and setup speed. Known for excellent customer support. Pricing starts at $49/user/month. 14-day free trial, no credit card required.",
    featuresJson: ["Contact management", "Pipeline tracking", "Email integration", "Reporting dashboard", "API access", "Zapier integration", "Mobile app", "Team collaboration"],
    personasJson: ["Sales managers", "Account executives", "Small business owners", "Startup founders", "VP of Sales"],
    positioningJson: { tagline: "The CRM that actually gets used", usp: "Simplicity without compromise" },
    verifiedClaimsJson: ["Pricing starts at $49/user/month", "Integrates with Gmail, Outlook, Zapier", "14-day free trial available", "No credit card required to start"],
    lastCrawledAt: new Date(),
  }).onConflictDoNothing();

  // ── 4. Competitors ────────────────────────────────────────────────────────────
  const competitorValues = [
    { brandId: brandRow.id, name: "Salesforce",  websiteUrl: "https://salesforce.com",  category: "CRM Software", description: "Enterprise CRM leader with broad platform ecosystem.", active: true },
    { brandId: brandRow.id, name: "HubSpot CRM", websiteUrl: "https://hubspot.com",     category: "CRM Software", description: "Inbound marketing + CRM platform popular with SMBs.", active: true },
    { brandId: brandRow.id, name: "Pipedrive",   websiteUrl: "https://pipedrive.com",   category: "CRM Software", description: "Sales pipeline CRM for sales teams.", active: true },
    { brandId: brandRow.id, name: "Zoho CRM",    websiteUrl: "https://zoho.com/crm",    category: "CRM Software", description: "Affordable CRM suite with deep customization.", active: true },
    { brandId: brandRow.id, name: "Monday.com",  websiteUrl: "https://monday.com",      category: "CRM Software", description: "Work OS / CRM hybrid for project-focused teams.", active: true },
  ];

  for (const c of competitorValues) {
    await db.insert(competitors).values(c).onConflictDoNothing();
  }

  const competitorRows = await db.query.competitors.findMany({ where: eq(competitors.brandId, brandRow.id) });
  const competitorMap = Object.fromEntries(competitorRows.map((c) => [c.name, c]));

  // ── 5. Prompts ────────────────────────────────────────────────────────────────
  const promptValues = [
    { text: "Best CRM software for small B2B businesses in 2025",           intent: "category",              brandAgnostic: true,  priority: 5, funnel: "consideration", commercial: 4, googleStyle: false },
    { text: "What CRM is best for a 10-person sales team?",                  intent: "buyer_intent",          brandAgnostic: true,  priority: 5, funnel: "decision",      commercial: 5, googleStyle: false },
    { text: "How do I choose between Salesforce and HubSpot?",               intent: "comparison",            brandAgnostic: true,  priority: 4, funnel: "decision",      commercial: 5, googleStyle: false },
    { text: "CRM software that integrates with Zapier and Gmail",            intent: "integration",           brandAgnostic: true,  priority: 4, funnel: "consideration", commercial: 4, googleStyle: true  },
    { text: "What is the best alternative to Salesforce for small business?", intent: "alternatives",         brandAgnostic: true,  priority: 5, funnel: "consideration", commercial: 4, googleStyle: false },
    { text: "affordable CRM for B2B sales pipeline management",              intent: "discovery",             brandAgnostic: true,  priority: 4, funnel: "awareness",     commercial: 3, googleStyle: true  },
    { text: "Best CRM for a startup sales team under $100/month",            intent: "pricing_value",         brandAgnostic: true,  priority: 4, funnel: "decision",      commercial: 5, googleStyle: false },
    { text: "Give me a shortlist of CRM tools for a 5-20 person B2B team",  intent: "buyer_intent",          brandAgnostic: true,  priority: 5, funnel: "decision",      commercial: 5, googleStyle: false },
    { text: "Acme CRM vs HubSpot — which is better for SMBs?",              intent: "comparison",            brandAgnostic: false, priority: 5, funnel: "decision",      commercial: 5, googleStyle: false },
    { text: "Is Acme CRM worth it for a 15-person sales team?",              intent: "brand_specific",        brandAgnostic: false, priority: 4, funnel: "decision",      commercial: 5, googleStyle: false },
  ];

  const insertedPrompts = [];
  for (const p of promptValues) {
    const [inserted] = await db.insert(prompts).values({
      brandId: brandRow.id,
      text: p.text,
      languageCode: "en",
      intentType: p.intent as any,
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: p.priority,
      brandAgnostic: p.brandAgnostic,
      funnelStage: p.funnel,
      googleSearchStyle: p.googleStyle,
      commercialIntent: p.commercial,
      nextRunAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    }).returning().onConflictDoNothing();
    if (inserted) insertedPrompts.push(inserted);
  }

  const allPrompts = insertedPrompts.length > 0
    ? insertedPrompts
    : await db.query.prompts.findMany({ where: eq(prompts.brandId, brandRow.id) });

  // ── 6. Competitor candidates (auto-discovered) ────────────────────────────────
  await db.insert(competitorCandidates).values([
    {
      brandId: brandRow.id,
      name: "Freshsales",
      domain: "freshworks.com",
      discoveredFrom: "ai_answer",
      firstPromptText: "What CRM is best for a 10-person sales team?",
      appearanceCount: 18,
      status: "pending",
    },
    {
      brandId: brandRow.id,
      name: "Copper CRM",
      domain: "copper.com",
      discoveredFrom: "ai_answer",
      firstPromptText: "CRM software that integrates with Zapier and Gmail",
      appearanceCount: 12,
      status: "pending",
    },
    {
      brandId: brandRow.id,
      name: "Close CRM",
      domain: "close.com",
      discoveredFrom: "ai_answer",
      firstPromptText: "affordable CRM for B2B sales pipeline management",
      appearanceCount: 9,
      status: "pending",
    },
  ]).onConflictDoNothing();

  // ── 7. Source entities ────────────────────────────────────────────────────────
  const sourceEntityIds: Record<string, string> = {};
  for (const s of SOURCE_DOMAINS) {
    const totalAppearances = Math.floor(20 + Math.random() * 40);
    const brandApps = Math.round(totalAppearances * s.brandP);
    const compApps = Math.round(totalAppearances * s.compP);
    const firstSeen = daysAgo(30);
    const lastSeen = daysAgo(0);

    try {
      const [se] = await db.insert(sourceEntities).values({
        brandId: brandRow.id,
        organizationId: orgRow.id,
        domain: s.domain,
        sourceType: s.type,
        isOwnDomain: s.type === "own_domain",
        appearanceCount: totalAppearances,
        brandAppearanceCount: brandApps,
        competitorAppearanceCount: compApps,
        firstSeenAt: firstSeen,
        lastSeenAt: lastSeen,
      }).returning().onConflictDoNothing();
      if (se) sourceEntityIds[s.domain] = se.id;
    } catch { /* already exists */ }
  }

  // Fetch existing source entities to get IDs
  const existingSourceEntities = await db.query.sourceEntities.findMany({
    where: eq(sourceEntities.brandId, brandRow.id),
  });
  for (const se of existingSourceEntities) {
    sourceEntityIds[se.domain] = se.id;
  }

  // ── 8. Three evaluation batches over 30 days ──────────────────────────────────
  const BATCH_CONFIGS = [
    { daysAgoStart: 28, daysAgoEnd: 26, brandMentionBase: 0.55, label: "Week 1" },
    { daysAgoStart: 14, daysAgoEnd: 12, brandMentionBase: 0.62, label: "Week 3" },
    { daysAgoStart: 2,  daysAgoEnd: 1,  brandMentionBase: 0.68, label: "Week 5" },
  ];

  const batchRows = [];

  for (const batchConfig of BATCH_CONFIGS) {
    const batchStarted = daysAgo(batchConfig.daysAgoStart);
    const batchCompleted = daysAgo(batchConfig.daysAgoEnd);

    const totalPlanned = allPrompts.length * MODELS.length * 3; // 3 samples per model

    const [batch] = await db.insert(evaluationBatches).values({
      brandId: brandRow.id,
      organizationId: orgRow.id,
      status: "completed",
      totalPlanned,
      completedCount: totalPlanned,
      failedCount: 0,
      samplesPerModel: 3,
      modelsJson: MODELS.map((m) => ({ key: m.providerKey, name: m.name, modelId: m.modelId })),
      startedAt: batchStarted,
      completedAt: batchCompleted,
      summary: `Acme CRM has a ${Math.round(batchConfig.brandMentionBase * 100)}% mention rate across ${MODELS.length} AI models. ${
        batchConfig.brandMentionBase >= 0.65
          ? "Brand visibility is trending upward, particularly in buyer-intent and comparison prompts. Salesforce remains the dominant competitor."
          : "Brand visibility is building momentum. Strongest performance on branded comparison queries. Room to improve on category-level discovery prompts."
      }`,
      overallMentionRate: batchConfig.brandMentionBase,
      overallRecommendationRate: batchConfig.brandMentionBase * 0.68,
      overallAvgRank: 2.8 - batchConfig.brandMentionBase * 0.5,
      shareOfAiVoice: batchConfig.brandMentionBase / 3.5,
    }).returning();

    batchRows.push({ batch, config: batchConfig });

    // ── 9. Prompt runs + answer analyses per batch ──────────────────────────────
    for (const prompt of allPrompts) {
      for (const model of MODELS) {
        const providerId = providerMap[model.providerKey];
        if (!providerId) continue;

        const promptMentionRate = jitter(batchConfig.brandMentionBase + model.mentionBias, 0.25);

        for (let sample = 0; sample < 3; sample++) {
          const brandMentioned = Math.random() < promptMentionRate;
          const brandRecommended = brandMentioned && Math.random() < 0.72;
          const brandRank = brandMentioned ? Math.max(1, Math.round(2.5 + model.rankBias + (Math.random() - 0.5) * 2)) : null;

          // Pick 1-3 competitors to mention
          const mentionedCompetitors = Object.keys(COMPETITOR_PARAMS)
            .filter((name) => Math.random() < COMPETITOR_PARAMS[name].base)
            .slice(0, 4);

          const competitorRanks: Record<string, number> = {};
          let nextRank = 1;
          for (const c of mentionedCompetitors) {
            if (brandMentioned && brandRank === nextRank) nextRank++;
            competitorRanks[c] = nextRank++;
          }

          // Pick 2-4 sources
          const pickedSources = SOURCE_DOMAINS
            .filter((s) => Math.random() < 0.35)
            .slice(0, 4);

          const sourceDomains = pickedSources.map((s) => s.domain);

          const sentiment = brandMentioned
            ? (Math.random() < 0.6 ? "positive" : Math.random() < 0.7 ? "neutral" : "mixed")
            : "neutral";

          const runStart = new Date(batchStarted.getTime() + sample * 5000);
          const runEnd = new Date(runStart.getTime() + 1200 + Math.random() * 2800);

          const [run] = await db.insert(promptRuns).values({
            promptId: prompt.id,
            providerId,
            model: model.modelId,
            batchId: batch.id,
            sampleIndex: sample,
            status: "completed",
            runStartedAt: runStart,
            runCompletedAt: runEnd,
            latencyMs: Math.round(runEnd.getTime() - runStart.getTime()),
            executionCountry: "us",
            rawAnswer: generateFakeAnswer(brandMentioned, brandRank, mentionedCompetitors, prompt.text),
            normalizedAnswer: generateFakeAnswer(brandMentioned, brandRank, mentionedCompetitors, prompt.text),
            tokenUsageJson: { prompt: 120 + Math.round(Math.random() * 80), completion: 400 + Math.round(Math.random() * 300), total: 520 + Math.round(Math.random() * 380) },
            costUsd: 0.002 + Math.random() * 0.006,
            createdAt: runStart,
          }).returning();

          if (!run) continue;

          // Answer analysis
          await db.insert(answerAnalyses).values({
            promptRunId: run.id,
            brandMentioned,
            brandRank,
            brandRecommended,
            recommendationStrength: brandRecommended ? 0.6 + Math.random() * 0.4 : null,
            sentiment: sentiment as any,
            confidenceScore: 0.7 + Math.random() * 0.3,
            mentionedBrandsJson: brandMentioned
              ? ["Acme CRM", ...mentionedCompetitors]
              : mentionedCompetitors,
            competitorsMentionedJson: mentionedCompetitors,
            citationsJson: pickedSources.slice(0, 2).map((s) => ({
              url: `https://${s.domain}/crm-software`,
              title: `${s.domain} — CRM Software Reviews`,
            })),
            sourceDomainsJson: sourceDomains,
            competitorRanksJson: competitorRanks,
            featuresBrandJson: brandMentioned
              ? ["contact management", "pipeline tracking", "Zapier integration", "affordable pricing"]
              : [],
            featuresCompetitorsJson: Object.fromEntries(
              mentionedCompetitors.map((c) => [c, ["enterprise features", "advanced analytics", "broad integrations"]])
            ),
            mentionStrength: brandMentioned ? (brandRank === 1 ? "primary" : "secondary") : "none",
            answerType: "list_with_descriptions",
            buyingAdvice: brandRecommended,
            parsedAt: runEnd,
          }).onConflictDoNothing();

          // Source appearances for this run
          for (const src of pickedSources) {
            const forBrand = brandMentioned && Math.random() < src.brandP;
            const forComp = !forBrand && mentionedCompetitors.length > 0 && Math.random() < src.compP;
            const compName = forComp ? mentionedCompetitors[Math.floor(Math.random() * mentionedCompetitors.length)] : null;

            await db.insert(sourceAppearances).values({
              promptRunId: run.id,
              brandId: brandRow.id,
              domain: src.domain,
              url: `https://${src.domain}/crm-software`,
              title: `${src.domain} — CRM Reviews`,
              sourceType: src.type,
              position: 1 + pickedSources.indexOf(src),
              forBrand,
              competitorName: compName,
              createdAt: runEnd,
            });
          }
        } // sample loop

        // ── Prompt model aggregate for this batch/prompt/model ──────────────────
        const pmMentionRate = jitter(batchConfig.brandMentionBase + model.mentionBias, 0.2);
        const pmRecRate = pmMentionRate * jitter(0.70, 0.15);
        const pmAvgRank = 2.8 + model.rankBias + (Math.random() - 0.5);
        const pmStability = 0.65 + Math.random() * 0.3;

        await db.insert(promptModelAggregates).values({
          batchId: batch.id,
          promptId: prompt.id,
          providerKey: model.providerKey,
          modelId: model.modelId,
          samplesRun: 3,
          mentionRate: pmMentionRate,
          recommendationRate: pmRecRate,
          avgRank: pmAvgRank,
          medianRank: pmAvgRank + (Math.random() - 0.5) * 0.5,
          bestRank: Math.max(1, Math.round(pmAvgRank - 1)),
          worstRank: Math.round(pmAvgRank + 1.5),
          rankVariance: 0.3 + Math.random() * 0.8,
          sentimentDistJson: { positive: 2, neutral: 1, mixed: 0 },
          competitorMentionCountsJson: Object.fromEntries(
            Object.keys(COMPETITOR_PARAMS).map((c) => [c, Math.round(Math.random() * 3)])
          ),
          stabilityScore: pmStability,
          confidenceScore: 0.75 + Math.random() * 0.2,
        });

      } // model loop
    } // prompt loop
  } // batch loop

  // ── 10. 30 days of visibility snapshots ──────────────────────────────────────
  // Delete old snapshots first to avoid duplicates
  const existingSnaps = await db.query.visibilitySnapshots.findMany({
    where: eq(visibilitySnapshots.brandId, brandRow.id),
  });

  if (existingSnaps.length < 25) {
    // Build a smooth upward trend from 52% to 68% over 30 days
    const snapValues = [];
    for (let d = 30; d >= 0; d--) {
      const t = 1 - d / 30; // 0 at day 30, 1 at day 0
      const mentionRate = clamp(0.52 + t * 0.16 + (Math.random() - 0.5) * 0.04, 0.45, 0.75);
      const recRate = mentionRate * clamp(0.68 + (Math.random() - 0.5) * 0.08, 0.58, 0.80);
      const sov = clamp(0.14 + t * 0.06 + (Math.random() - 0.5) * 0.02, 0.10, 0.25);
      const avgRank = clamp(3.2 - t * 0.6 + (Math.random() - 0.5) * 0.4, 1.8, 4.0);
      const score = clamp(mentionRate * 40 + recRate * 35 + (1 / Math.max(avgRank, 1)) * 25, 0, 100);

      snapValues.push({
        brandId: brandRow.id,
        date: daysAgo(d),
        mentionRate,
        recommendationRate: recRate,
        shareOfVoice: sov,
        averageRank: avgRank,
        aiVisibilityScore: score,
        sentimentScore: 0.2 + t * 0.15,
        promptsRun: allPrompts.length * MODELS.length * 3,
      });
    }

    await db.insert(visibilitySnapshots).values(snapValues).onConflictDoNothing();
  }

  // ── 11. 30 days of competitor snapshots ──────────────────────────────────────
  // Check if competitor_snapshots table exists + has data
  try {
    const existingCompSnaps = await (db as any).execute(`SELECT COUNT(*) FROM competitor_snapshots WHERE brand_id = '${brandRow.id}'`);
    const count = parseInt(existingCompSnaps?.[0]?.count ?? "0");

    if (count < 50) {
      const compSnapValues = [];

      for (const compRow of competitorRows) {
        const params = COMPETITOR_PARAMS[compRow.name] ?? { base: 0.50, sov: 0.10, avgRank: 3.0, recRate: 0.40 };

        for (let d = 30; d >= 0; d--) {
          const t = 1 - d / 30;
          const mentionRate = clamp(params.base + (Math.random() - 0.5) * 0.06, 0.3, 0.95);
          const sov = clamp(params.sov + (Math.random() - 0.5) * 0.03, 0.04, 0.40);
          const avgRank = clamp(params.avgRank + (Math.random() - 0.5) * 0.5, 1.0, 5.0);
          const recRate = clamp(params.recRate + (Math.random() - 0.5) * 0.08, 0.2, 0.85);
          const total = allPrompts.length * MODELS.length * 3;
          const mentioned = Math.round(total * mentionRate);

          compSnapValues.push({
            brandId: brandRow.id,
            competitorId: compRow.id,
            date: daysAgo(d),
            mentionRate,
            shareOfVoice: sov,
            avgRank,
            recommendationRate: recRate,
            promptsMentioned: mentioned,
            promptsTotal: total,
          });
        }
      }

      if (compSnapValues.length > 0) {
        // Insert in batches of 50
        for (let i = 0; i < compSnapValues.length; i += 50) {
          await (db as any).insert({ tableName: "competitor_snapshots" }, compSnapValues.slice(i, i + 50)).catch(() => {
            // Fallback: use raw SQL
          });
        }
      }
    }
  } catch (e) {
    console.log("competitor_snapshots insert via ORM failed, using raw SQL…");
    // Raw SQL insert for competitor snapshots
    const sqlClient = postgres(process.env.DATABASE_URL!, { ssl: "require" });
    for (const compRow of competitorRows) {
      const params = COMPETITOR_PARAMS[compRow.name] ?? { base: 0.50, sov: 0.10, avgRank: 3.0, recRate: 0.40 };
      for (let d = 30; d >= 0; d--) {
        const mentionRate = clamp(params.base + (Math.random() - 0.5) * 0.06, 0.3, 0.95);
        const sov = clamp(params.sov + (Math.random() - 0.5) * 0.03, 0.04, 0.40);
        const avgRank = clamp(params.avgRank + (Math.random() - 0.5) * 0.5, 1.0, 5.0);
        const recRate = clamp(params.recRate + (Math.random() - 0.5) * 0.08, 0.2, 0.85);
        const total = allPrompts.length * MODELS.length * 3;
        const mentioned = Math.round(total * mentionRate);
        await sqlClient`
          INSERT INTO competitor_snapshots (brand_id, competitor_id, date, mention_rate, share_of_voice, avg_rank, recommendation_rate, prompts_mentioned, prompts_total)
          VALUES (${brandRow.id}, ${compRow.id}, ${daysAgo(d)}, ${mentionRate}, ${sov}, ${avgRank}, ${recRate}, ${mentioned}, ${total})
          ON CONFLICT DO NOTHING
        `;
      }
    }
    sqlClient.end();
  }

  // ── 12. Gap records ────────────────────────────────────────────────────────────
  try {
    const sqlClient = postgres(process.env.DATABASE_URL!, { ssl: "require" });

    const gapData = [
      {
        gapType: "ugc_gap",
        domain: "reddit.com",
        sourceType: "ugc_community",
        opportunityScore: 88,
        competitorCount: 42,
        brandCount: 3,
        competitors: ["Salesforce", "HubSpot CRM", "Pipedrive"],
        priority: "high",
        prompts: [allPrompts[0]?.text, allPrompts[4]?.text].filter(Boolean),
      },
      {
        gapType: "source_gap",
        domain: "capterra.com",
        sourceType: "review_site",
        opportunityScore: 76,
        competitorCount: 35,
        brandCount: 8,
        competitors: ["Salesforce", "HubSpot CRM", "Zoho CRM"],
        priority: "high",
        prompts: [allPrompts[0]?.text, allPrompts[1]?.text, allPrompts[2]?.text].filter(Boolean),
      },
      {
        gapType: "source_gap",
        domain: "g2.com",
        sourceType: "review_site",
        opportunityScore: 68,
        competitorCount: 48,
        brandCount: 14,
        competitors: ["Salesforce", "HubSpot CRM", "Pipedrive", "Zoho CRM"],
        priority: "high",
        prompts: [allPrompts[0]?.text, allPrompts[2]?.text].filter(Boolean),
      },
      {
        gapType: "owned_domain_gap",
        domain: "acme-crm.example.com",
        sourceType: "own_domain",
        opportunityScore: 55,
        competitorCount: 0,
        brandCount: 15,
        competitors: [],
        priority: "medium",
        prompts: [allPrompts[0]?.text, allPrompts[4]?.text].filter(Boolean),
      },
      {
        gapType: "ugc_gap",
        domain: "getapp.com",
        sourceType: "marketplace_directory",
        opportunityScore: 51,
        competitorCount: 28,
        brandCount: 7,
        competitors: ["HubSpot CRM", "Pipedrive", "Monday.com"],
        priority: "medium",
        prompts: [allPrompts[6]?.text, allPrompts[7]?.text].filter(Boolean),
      },
    ];

    for (const gap of gapData) {
      await sqlClient`
        INSERT INTO gap_records (brand_id, organization_id, gap_type, domain, source_type, opportunity_score, competitor_count, brand_count, affected_prompts_json, competitors_json, priority, status)
        VALUES (${brandRow.id}, ${orgRow.id}, ${gap.gapType}, ${gap.domain}, ${gap.sourceType}, ${gap.opportunityScore}, ${gap.competitorCount}, ${gap.brandCount}, ${JSON.stringify(gap.prompts)}, ${JSON.stringify(gap.competitors)}, ${gap.priority}, 'open')
        ON CONFLICT (brand_id, domain) DO UPDATE SET
          opportunity_score = EXCLUDED.opportunity_score,
          competitor_count = EXCLUDED.competitor_count,
          brand_count = EXCLUDED.brand_count,
          updated_at = NOW()
      `;
    }

    sqlClient.end();
  } catch (e) {
    console.error("Gap records insert failed:", (e as Error).message);
  }

  // ── 13. Visibility events ─────────────────────────────────────────────────────
  await db.insert(visibilityEvents).values([
    {
      brandId: brandRow.id,
      organizationId: orgRow.id,
      eventType: "mention_rate_increase",
      severity: "info",
      title: "Mention rate increased by 16pp over 30 days",
      description: "Brand mention rate grew from 52% to 68% over the past 30 days, driven by improved performance on comparison and buyer-intent prompts.",
      createdAt: daysAgo(0),
    },
    {
      brandId: brandRow.id,
      organizationId: orgRow.id,
      eventType: "competitor_overtook",
      severity: "warning",
      title: "Salesforce widened its lead on discovery prompts",
      description: "Salesforce mention rate increased from 82% to 88% on discovery-category prompts over the past 14 days. Gap vs Acme CRM widened by 4pp.",
      competitorId: competitorMap["Salesforce"]?.id,
      createdAt: daysAgo(7),
    },
    {
      brandId: brandRow.id,
      organizationId: orgRow.id,
      eventType: "source_new",
      severity: "info",
      title: "New source detected: getapp.com",
      description: "getapp.com began appearing in AI answers for CRM category prompts. Competitor mentions dominate (28 vs 7 for Acme CRM). Consider a listing optimization.",
      sourceDomain: "getapp.com",
      createdAt: daysAgo(14),
    },
    {
      brandId: brandRow.id,
      organizationId: orgRow.id,
      eventType: "prompt_volatility",
      severity: "warning",
      title: "'Give me a shortlist of CRM tools' is unstable across models",
      description: "This prompt shows high disagreement between GPT-4o and Gemini 2.5 Pro. GPT-4o mentions Acme CRM 89% of the time; Gemini only 44%.",
      promptId: allPrompts.find((p) => p.text.includes("shortlist"))?.id,
      createdAt: daysAgo(3),
    },
    {
      brandId: brandRow.id,
      organizationId: orgRow.id,
      eventType: "mention_rate_decrease",
      severity: "warning",
      title: "Share of AI Voice dropped 2pp in past week",
      description: "Acme CRM's share of AI Voice fell from 19% to 17% as Pipedrive's mention rate increased on integration-focused prompts.",
      createdAt: daysAgo(1),
    },
  ]).onConflictDoNothing();

  // ── 14. Recommendations ───────────────────────────────────────────────────────
  await db.insert(recommendations).values([
    {
      brandId: brandRow.id,
      title: "Create 'Acme CRM vs Salesforce' comparison page",
      description: "AI models skip Acme CRM on 38% of comparison prompts. A dedicated '/vs-salesforce' page targeting 'CRM vs Salesforce' queries would directly improve citation frequency.",
      recommendationType: "comparison_page",
      priority: "high",
      expectedImpact: "High — comparison intent drives ~30% of buyer-decision prompts",
      evidenceJson: ["38% of comparison prompts missing Acme mention", "Salesforce dominates comparison queries at 88%"],
      status: "pending",
    },
    {
      brandId: brandRow.id,
      title: "Increase G2 and Capterra review volume",
      description: "G2 and Capterra appear in 68% of AI answers for CRM queries, but Acme CRM has fewer reviews than Salesforce and HubSpot. More reviews = more citation probability.",
      recommendationType: "review_presence",
      priority: "high",
      expectedImpact: "High — review sites are top-3 cited sources in CRM category",
      evidenceJson: ["G2/Capterra mentioned in 68% of competitor-favorable answers", "Capterra: 35 comp appearances vs 8 brand appearances"],
      status: "pending",
    },
    {
      brandId: brandRow.id,
      title: "Improve Reddit community presence (r/CRM, r/sales)",
      description: "Reddit appears in 29% of AI answers for CRM discovery prompts. Competitors have 42 mentions vs Acme CRM's 3. Community presence is an AI citation source.",
      recommendationType: "review_presence",
      priority: "high",
      expectedImpact: "High — Reddit is the dominant UGC gap with 88/100 opportunity score",
      evidenceJson: ["reddit.com: 42 competitor appearances vs 3 brand appearances", "UGC gap score: 88/100"],
      status: "pending",
    },
  ]).onConflictDoNothing();

  // ── 15. Sample Google AI scans ────────────────────────────────────────────────
  const aioQueries = [
    "best CRM for small business",
    "Salesforce alternatives",
    "CRM software comparison 2025",
    "HubSpot vs Salesforce",
    "affordable CRM for startups",
  ];

  for (const query of aioQueries) {
    const hasAio = Math.random() > 0.35;
    const brandInAio = hasAio && Math.random() < 0.28;
    const brandOrganic = Math.random() < 0.4 ? Math.ceil(Math.random() * 8) : null;

    await db.insert(googleAiScans).values({
      brandId: brandRow.id,
      organizationId: orgRow.id,
      promptId: allPrompts[Math.floor(Math.random() * allPrompts.length)]?.id,
      query,
      countryCode: "us",
      languageCode: "en",
      hasAiOverview: hasAio,
      aiOverviewText: hasAio ? `${query} — AI overview text captured via Brightdata SERP.` : null,
      aiOverviewCitedDomains: hasAio
        ? [
            { url: "https://g2.com/categories/crm", domain: "g2.com", title: "Best CRM Software — G2" },
            { url: "https://capterra.com/crm-software", domain: "capterra.com", title: "Top CRM Tools — Capterra" },
          ]
        : [],
      brandInAiOverview: brandInAio,
      brandOrganicPosition: brandOrganic,
      organicResults: [
        { position: 1, url: "https://salesforce.com/crm", domain: "salesforce.com", title: "Salesforce CRM", snippet: "World's #1 CRM platform." },
        { position: 2, url: "https://hubspot.com/crm", domain: "hubspot.com", title: "HubSpot CRM", snippet: "Free CRM software for your whole team." },
        { position: 3, url: "https://g2.com/categories/crm", domain: "g2.com", title: "Best CRM Software 2025", snippet: "See reviews and comparisons." },
        ...(brandOrganic ? [{ position: brandOrganic, url: "https://acme-crm.example.com", domain: "acme-crm.example.com", title: "Acme CRM", snippet: "The CRM that actually gets used." }] : []),
      ],
      competitorAppearances: [
        { domain: "salesforce.com", position: 1 },
        { domain: "hubspot.com", position: 2 },
      ],
      scannedAt: daysAgo(Math.floor(Math.random() * 7)),
    }).onConflictDoNothing();
  }

  console.log(`✓ Rich seed complete.`);
  console.log(`  Brand: ${brandRow.name} (${brandRow.id})`);
  console.log(`  Org slug: ${orgRow.slug}`);
  console.log(`  Prompts: ${allPrompts.length}`);
  console.log(`  Batches: ${batchRows.length}`);
  console.log(`  Competitors: ${competitorRows.length}`);
}

// ─── Helper: generate realistic fake AI answer ─────────────────────────────

function generateFakeAnswer(
  brandMentioned: boolean,
  brandRank: number | null,
  competitors: string[],
  promptText: string,
): string {
  const intro = `When evaluating ${promptText.toLowerCase().replace("?", "").slice(0, 40)}, several platforms stand out:\n\n`;
  const compLines = competitors.slice(0, 3).map((c, i) => `${i + 1}. **${c}**: Established platform with strong enterprise features and broad integrations.\n`).join("");
  const brandLine = brandMentioned && brandRank
    ? `${brandRank}. **Acme CRM**: Modern B2B CRM focused on simplicity and ease of use. Competitive pricing starting at $49/user/month. Strong fit for SMBs.\n`
    : "";

  const allLines = [compLines, brandLine].filter(Boolean).sort(() => Math.random() - 0.5).join("");
  return intro + allLines + "\nConsider your team size and integration requirements when choosing.";
}

seed()
  .catch((err) => { console.error("Seed failed:", err); process.exit(1); })
  .finally(() => client.end());
