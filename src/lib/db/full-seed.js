// @ts-check
"use strict";

/**
 * Comprehensive clevvr.io seed — 90 days of realistic AI visibility data.
 * Run: node --env-file=.env.local src/lib/db/full-seed.js
 */

const postgres = require("postgres");

const sql = postgres(process.env.DATABASE_URL, {
  ssl: "require",
  max: 1,
  prepare: false,
  idle_timeout: 60,
});

// ─── Helpers ────────────────────────────────────────────────────────────────

function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ORG_ID = uuid();
const USER_ID = uuid();
const BRAND_ID = uuid();

const MODELS = [
  { providerKey: "openai",    modelId: "openai/gpt-4o",                         name: "GPT-4o" },
  { providerKey: "anthropic", modelId: "anthropic/claude-opus-4",               name: "Claude Opus 4" },
  { providerKey: "gemini",    modelId: "google/gemini-2.5-pro",                 name: "Gemini 2.5 Pro" },
  { providerKey: "meta",      modelId: "meta-llama/llama-3.3-70b-instruct",     name: "Llama 3.3 70B" },
];

const LOCATIONS = [
  { countryCode: "us", name: "United States" },
  { countryCode: "gb", name: "United Kingdom" },
  { countryCode: "de", name: "Germany" },
  { countryCode: "no", name: "Norway" },
];

// Competitor data with realistic visibility profiles
const COMPETITOR_DEFS = [
  { name: "Salesforce",  domain: "salesforce.com",  mentionBase: 0.82, recBase: 0.70, rankBase: 1.4 },
  { name: "HubSpot",     domain: "hubspot.com",     mentionBase: 0.75, recBase: 0.62, rankBase: 1.9 },
  { name: "Pipedrive",   domain: "pipedrive.com",   mentionBase: 0.60, recBase: 0.48, rankBase: 2.8 },
  { name: "Zoho CRM",    domain: "zoho.com",        mentionBase: 0.52, recBase: 0.38, rankBase: 3.2 },
  { name: "Monday CRM",  domain: "monday.com",      mentionBase: 0.44, recBase: 0.30, rankBase: 3.8 },
  { name: "Freshsales",  domain: "freshworks.com",  mentionBase: 0.35, recBase: 0.24, rankBase: 4.1 },
  { name: "Close CRM",   domain: "close.com",       mentionBase: 0.28, recBase: 0.18, rankBase: 4.5 },
  { name: "Streak",      domain: "streak.com",      mentionBase: 0.18, recBase: 0.12, rankBase: 5.2 },
];

// Our brand starts at 55% mention, trends to 68% over 90 days
const BRAND_MENTION_START = 0.38;
const BRAND_MENTION_END   = 0.62;

// 50 domains used as sources
const SOURCE_DOMAINS = [
  { domain: "g2.com",             type: "review_site",           weight: 0.9 },
  { domain: "capterra.com",       type: "review_site",           weight: 0.85 },
  { domain: "getapp.com",         type: "review_site",           weight: 0.75 },
  { domain: "trustradius.com",    type: "review_site",           weight: 0.70 },
  { domain: "softwareadvice.com", type: "review_site",           weight: 0.65 },
  { domain: "reddit.com",         type: "ugc_community",         weight: 0.80 },
  { domain: "quora.com",          type: "ugc_community",         weight: 0.60 },
  { domain: "stackoverflow.com",  type: "ugc_community",         weight: 0.45 },
  { domain: "salesforce.com",     type: "competitor_domain",     weight: 0.70 },
  { domain: "hubspot.com",        type: "competitor_domain",     weight: 0.65 },
  { domain: "pipedrive.com",      type: "competitor_domain",     weight: 0.50 },
  { domain: "zoho.com",           type: "competitor_domain",     weight: 0.40 },
  { domain: "forbes.com",         type: "news_media",            weight: 0.55 },
  { domain: "techcrunch.com",     type: "news_media",            weight: 0.50 },
  { domain: "businessinsider.com",type: "news_media",            weight: 0.45 },
  { domain: "entrepreneur.com",   type: "blog_publication",      weight: 0.40 },
  { domain: "medium.com",         type: "blog_publication",      weight: 0.38 },
  { domain: "zapier.com",         type: "marketplace_directory", weight: 0.55 },
  { domain: "appsumo.com",        type: "marketplace_directory", weight: 0.40 },
  { domain: "producthunt.com",    type: "marketplace_directory", weight: 0.50 },
  { domain: "wikipedia.org",      type: "reference_wiki",        weight: 0.60 },
  { domain: "linkedin.com",       type: "social_media",          weight: 0.35 },
  { domain: "youtube.com",        type: "social_media",          weight: 0.30 },
  { domain: "docs.microsoft.com", type: "documentation",         weight: 0.25 },
  { domain: "acmecrm.com",        type: "own_domain",            weight: 0.45 },
];

// 40 prompts across intent types
const PROMPT_DEFS = [
  // Discovery — brand likely wins
  { text: "What is the best CRM software for small businesses?",          intent: "discovery",             commercial: 4, brandWinRate: 0.60 },
  { text: "Best CRM tools for B2B sales teams",                          intent: "discovery",             commercial: 5, brandWinRate: 0.55 },
  { text: "Top rated CRM systems for startups",                          intent: "discovery",             commercial: 4, brandWinRate: 0.58 },
  { text: "Which CRM should I use for my business?",                     intent: "discovery",             commercial: 3, brandWinRate: 0.52 },
  { text: "CRM software recommendations for sales teams",                intent: "discovery",             commercial: 4, brandWinRate: 0.50 },
  // Category — brand competitive
  { text: "Compare the top CRM platforms in 2024",                       intent: "comparison",            commercial: 5, brandWinRate: 0.45 },
  { text: "CRM software comparison: features and pricing",               intent: "comparison",            commercial: 5, brandWinRate: 0.42 },
  { text: "Salesforce vs HubSpot vs alternatives",                       intent: "comparison",            commercial: 5, brandWinRate: 0.35 },
  { text: "Best enterprise CRM versus SMB CRM",                          intent: "comparison",            commercial: 4, brandWinRate: 0.40 },
  { text: "Free CRM vs paid CRM software comparison",                    intent: "comparison",            commercial: 4, brandWinRate: 0.38 },
  // Problem-based — brand struggles
  { text: "How to manage customer relationships at scale?",              intent: "problem_based",         commercial: 3, brandWinRate: 0.30 },
  { text: "Sales pipeline management tools and techniques",              intent: "problem_based",         commercial: 4, brandWinRate: 0.32 },
  { text: "How to automate sales follow-up emails?",                     intent: "problem_based",         commercial: 4, brandWinRate: 0.28 },
  { text: "Best way to track customer interactions and history",         intent: "problem_based",         commercial: 3, brandWinRate: 0.25 },
  { text: "How to improve sales team productivity with software?",       intent: "problem_based",         commercial: 4, brandWinRate: 0.30 },
  // Alternatives
  { text: "Best alternatives to Salesforce",                            intent: "alternatives",          commercial: 5, brandWinRate: 0.55 },
  { text: "Cheaper alternatives to HubSpot CRM",                        intent: "alternatives",          commercial: 5, brandWinRate: 0.58 },
  { text: "Salesforce competitors worth considering",                   intent: "alternatives",          commercial: 5, brandWinRate: 0.52 },
  { text: "HubSpot alternatives for growing companies",                 intent: "alternatives",          commercial: 4, brandWinRate: 0.50 },
  { text: "Best Pipedrive alternative for small teams",                 intent: "alternatives",          commercial: 4, brandWinRate: 0.60 },
  // Feature-specific
  { text: "CRM with the best email integration",                        intent: "feature_specific",      commercial: 4, brandWinRate: 0.45 },
  { text: "CRM software with built-in reporting and analytics",         intent: "feature_specific",      commercial: 4, brandWinRate: 0.40 },
  { text: "CRM with the best mobile app",                               intent: "feature_specific",      commercial: 3, brandWinRate: 0.38 },
  { text: "CRM platforms with strong API and integrations",             intent: "feature_specific",      commercial: 4, brandWinRate: 0.35 },
  { text: "Best CRM with sales forecasting features",                   intent: "feature_specific",      commercial: 5, brandWinRate: 0.42 },
  // Product recommendation
  { text: "Which CRM is best for e-commerce businesses?",               intent: "product_recommendation",commercial: 5, brandWinRate: 0.48 },
  { text: "CRM software for real estate agents",                        intent: "product_recommendation",commercial: 4, brandWinRate: 0.30 },
  { text: "Best CRM for SaaS companies",                                intent: "product_recommendation",commercial: 5, brandWinRate: 0.55 },
  { text: "CRM recommendations for marketing agencies",                 intent: "product_recommendation",commercial: 4, brandWinRate: 0.45 },
  { text: "Which CRM works best for B2C sales?",                        intent: "product_recommendation",commercial: 5, brandWinRate: 0.35 },
  // Pricing/value
  { text: "Affordable CRM software with good features",                 intent: "pricing_value",         commercial: 5, brandWinRate: 0.58 },
  { text: "Best free CRM software for small businesses",                intent: "pricing_value",         commercial: 3, brandWinRate: 0.40 },
  { text: "CRM software pricing comparison 2024",                       intent: "pricing_value",         commercial: 5, brandWinRate: 0.35 },
  { text: "Is Salesforce worth the price?",                             intent: "pricing_value",         commercial: 4, brandWinRate: 0.65 },
  { text: "Cost-effective CRM for growing teams",                       intent: "pricing_value",         commercial: 5, brandWinRate: 0.55 },
  // Buyer intent — brand strong
  { text: "Buy CRM software online",                                    intent: "buyer_intent",          commercial: 5, brandWinRate: 0.62 },
  { text: "CRM software trial sign up",                                 intent: "buyer_intent",          commercial: 5, brandWinRate: 0.58 },
  { text: "CRM demo request for sales teams",                           intent: "buyer_intent",          commercial: 5, brandWinRate: 0.60 },
  { text: "CRM software for 50-person sales team pricing",              intent: "buyer_intent",          commercial: 5, brandWinRate: 0.55 },
  { text: "Enterprise CRM implementation services",                     intent: "buyer_intent",          commercial: 5, brandWinRate: 0.50 },
];

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log("Clearing existing demo data...");

  // Wipe demo org if it exists — cascade order matters
  const [demoOrg] = await sql`SELECT id FROM organizations WHERE slug = 'demo'`;
  if (demoOrg) {
    const [demoBrand] = await sql`SELECT id FROM brands WHERE organization_id = ${demoOrg.id} LIMIT 1`;
    if (demoBrand) {
      await sql`UPDATE prompt_runs SET batch_id = NULL WHERE prompt_id IN (SELECT id FROM prompts WHERE brand_id = ${demoBrand.id})`;
    }
    await sql`DELETE FROM organizations WHERE id = ${demoOrg.id}`;
  }

  console.log("Creating organization, user, brand...");

  await sql`
    INSERT INTO organizations (id, name, slug, plan, prompt_runs_limit, brands_limit, competitors_limit, seats_limit)
    VALUES (${ORG_ID}, 'Demo Organization', 'demo', 'growth', 10000, 5, 20, 5)
  `;

  const [existingUser] = await sql`SELECT id FROM users WHERE email = 'demo@clevvr.io'`;
  const resolvedUserId = existingUser ? existingUser.id : USER_ID;
  if (!existingUser) {
    await sql`INSERT INTO users (id, supabase_user_id, email, name) VALUES (${USER_ID}, ${uuid()}, 'demo@clevvr.io', 'Demo User')`;
  }

  await sql`
    INSERT INTO organization_members (id, organization_id, user_id, role)
    VALUES (${uuid()}, ${ORG_ID}, ${resolvedUserId}, 'owner')
    ON CONFLICT DO NOTHING
  `;

  await sql`
    INSERT INTO brands (id, organization_id, name, website_url, description, primary_category, default_language, default_location, active)
    VALUES (${BRAND_ID}, ${ORG_ID}, 'Acme CRM', 'https://acmecrm.com', 'Modern CRM built for growing B2B sales teams', 'CRM Software', 'en', 'us', true)
  `;

  await sql`
    INSERT INTO brand_profiles (id, brand_id, crawl_summary, features_json, positioning_json, crawl_status, last_crawled_at)
    VALUES (
      ${uuid()}, ${BRAND_ID},
      'Acme CRM is a modern CRM platform designed for B2B sales teams. Core features include pipeline management, email automation, reporting, and integrations with 300+ tools.',
      ${JSON.stringify(["Pipeline management", "Email automation", "Sales forecasting", "Team collaboration", "API integrations", "Mobile app", "Reporting dashboard", "Lead scoring"])},
      ${JSON.stringify({ tagline: "CRM that actually gets used", target: "SMB and mid-market B2B", differentiator: "Simplicity without sacrificing power" })},
      'complete',
      ${new Date().toISOString()}
    )
  `;

  // AI Providers
  console.log("Creating AI providers...");
  const providerIds = {};
  for (const m of MODELS) {
    const pid = uuid();
    providerIds[m.providerKey] = pid;
    await sql`
      INSERT INTO ai_providers (id, name, provider_key, active, default_model)
      VALUES (${pid}, ${m.name}, ${m.providerKey}, true, ${m.modelId})
      ON CONFLICT (provider_key) DO UPDATE SET default_model = EXCLUDED.default_model
      RETURNING id
    `;
    // fetch actual id if conflict
    const [row] = await sql`SELECT id FROM ai_providers WHERE provider_key = ${m.providerKey}`;
    providerIds[m.providerKey] = row.id;
  }

  // Locations
  console.log("Creating locations...");
  const locationIds = {};
  for (const loc of LOCATIONS) {
    const lid = uuid();
    await sql`
      INSERT INTO locations (id, organization_id, name, country_code)
      VALUES (${lid}, ${ORG_ID}, ${loc.name}, ${loc.countryCode})
    `;
    locationIds[loc.countryCode] = lid;
  }

  // Competitors
  console.log("Creating competitors...");
  const competitorIds = [];
  for (const c of COMPETITOR_DEFS) {
    const cid = uuid();
    await sql`
      INSERT INTO competitors (id, brand_id, name, website_url, description, active)
      VALUES (${cid}, ${BRAND_ID}, ${c.name}, ${'https://' + c.domain}, ${'Leading CRM platform — ' + c.name}, true)
    `;
    competitorIds.push({ ...c, id: cid });
  }

  // Competitor candidates
  const candidates = ["Nimble CRM", "Copper CRM", "Insightly", "Nutshell CRM", "Apptivo"];
  for (const name of candidates) {
    await sql`
      INSERT INTO competitor_candidates (id, brand_id, name, discovered_from, appearance_count, status)
      VALUES (${uuid()}, ${BRAND_ID}, ${name}, 'ai_answer', ${randInt(2,12)}, 'pending')
      ON CONFLICT DO NOTHING
    `;
  }

  // Prompts
  console.log("Creating prompts...");
  const promptIds = [];
  for (let i = 0; i < PROMPT_DEFS.length; i++) {
    const p = PROMPT_DEFS[i];
    const pid = uuid();
    await sql`
      INSERT INTO prompts (id, brand_id, text, language_code, intent_type, priority, active, created_by, schedule_frequency, sample_count, brand_agnostic, commercial_intent, google_search_style, last_run_at)
      VALUES (
        ${pid}, ${BRAND_ID}, ${p.text}, 'en', ${p.intent}, ${p.commercial}, true, 'ai', 'weekly', 3, true, ${p.commercial},
        ${i < 5},
        ${daysAgo(2).toISOString()}
      )
    `;
    promptIds.push({ ...p, id: pid, index: i });
  }

  // Source entities
  console.log("Creating source entities...");
  const sourceEntityIds = {};
  for (const s of SOURCE_DOMAINS) {
    const sid = uuid();
    const apps = randInt(20, 180);
    const brandApps = Math.round(apps * (s.type === "own_domain" ? 0.8 : s.weight * 0.4));
    const compApps = Math.round(apps * (s.type === "competitor_domain" ? 0.9 : s.weight * 0.6));
    await sql`
      INSERT INTO source_entities (id, brand_id, organization_id, domain, source_type, appearance_count, brand_appearance_count, competitor_appearance_count, is_own_domain, first_seen_at, last_seen_at)
      VALUES (
        ${sid}, ${BRAND_ID}, ${ORG_ID}, ${s.domain}, ${s.type},
        ${apps}, ${brandApps}, ${compApps}, ${s.type === "own_domain"},
        ${daysAgo(89).toISOString()}, ${daysAgo(1).toISOString()}
      )
      ON CONFLICT DO NOTHING
    `;
    sourceEntityIds[s.domain] = sid;
  }

  // ─── Evaluation batches + runs ─────────────────────────────────────────────
  // Create 3 batches: 88 days ago, 45 days ago, 3 days ago
  const BATCH_DAYS = [88, 45, 3];
  const batchIds = [];

  for (const daysBack of BATCH_DAYS) {
    const batchId = uuid();
    const batchDate = daysAgo(daysBack);
    const totalPlanned = PROMPT_DEFS.length * MODELS.length * 3; // 40 prompts × 4 models × 3 samples = 480
    batchIds.push({ id: batchId, date: batchDate, daysBack });

    console.log(`Creating batch (${daysBack} days ago)...`);

    await sql`
      INSERT INTO evaluation_batches (id, brand_id, organization_id, status, total_planned, completed_count, failed_count, samples_per_model, models_json, started_at, completed_at)
      VALUES (
        ${batchId}, ${BRAND_ID}, ${ORG_ID}, 'completed', ${totalPlanned}, ${totalPlanned - randInt(2, 8)}, ${randInt(0, 3)}, 3,
        ${JSON.stringify(MODELS.map(m => ({ key: m.providerKey, name: m.name, modelId: m.modelId })))},
        ${batchDate.toISOString()},
        ${new Date(batchDate.getTime() + 3600000).toISOString()}
      )
    `;

    // Progress factor: brand improves over time
    const ageFactor = 1 - (daysBack / 90); // 0 = oldest, 1 = newest

    // For each prompt × model × sample
    for (const prompt of promptIds) {
      for (const model of MODELS) {
        for (let sample = 0; sample < 3; sample++) {
          const runId = uuid();
          const providerId = providerIds[model.providerKey];

          // Brand mention decision for this run
          const brandMentionProb = clamp(
            prompt.brandWinRate * (0.8 + ageFactor * 0.4) + rand(-0.1, 0.1),
            0.05, 0.95
          );
          const brandMentioned = Math.random() < brandMentionProb;

          // Competitor selection for this run
          const activeComps = competitorIds.filter(c => Math.random() < c.mentionBase);
          const allMentionedNames = brandMentioned
            ? ["Acme CRM", ...activeComps.map(c => c.name)]
            : activeComps.map(c => c.name);

          // Ranks
          let brandRank = null;
          if (brandMentioned) {
            // Sort by mention base desc (brand competes)
            const sorted = [...activeComps].sort((a, b) => b.mentionBase - a.mentionBase);
            const betterThan = sorted.filter(c => c.mentionBase > brandMentionProb).length;
            brandRank = betterThan + 1 + (brandMentioned ? 0 : 0);
            brandRank = clamp(brandRank, 1, 6);
          }

          const brandRecommended = brandMentioned && Math.random() < (prompt.brandWinRate * 0.8);
          const sentiment = brandMentioned
            ? (brandRecommended ? pick(["positive", "positive", "positive", "neutral"]) : pick(["neutral", "neutral", "positive", "negative"]))
            : "neutral";

          const latency = randInt(800, 4500);
          const inputTokens = randInt(50, 200);
          const outputTokens = randInt(150, 800);

          const rawAnswer = generateRawAnswer(prompt.text, brandMentioned, brandRecommended, brandRank, activeComps);

          await sql`
            INSERT INTO prompt_runs (id, prompt_id, provider_id, model, batch_id, sample_index, run_started_at, run_completed_at, latency_ms, execution_country, status, raw_answer, normalized_answer, token_usage_json, cost_usd, created_at)
            VALUES (
              ${runId}, ${prompt.id}, ${providerId}, ${model.modelId}, ${batchId},
              ${sample}, ${batchDate.toISOString()}, ${new Date(batchDate.getTime() + latency).toISOString()},
              ${latency}, 'us', 'completed', ${rawAnswer}, ${rawAnswer},
              ${JSON.stringify({ prompt: inputTokens, completion: outputTokens, total: inputTokens + outputTokens })},
              ${Number((outputTokens * 0.000015).toFixed(6))},
              ${batchDate.toISOString()}
            )
          `;

          // Answer analysis
          const analysisId = uuid();
          const competitorRanks = {};
          activeComps.forEach((c, i) => { competitorRanks[c.name] = i + 1; });

          const citedDomains = SOURCE_DOMAINS
            .filter(s => Math.random() < s.weight * 0.4)
            .slice(0, randInt(2, 6));

          await sql`
            INSERT INTO answer_analyses (id, prompt_run_id, brand_mentioned, brand_rank, brand_recommended, recommendation_strength, sentiment, confidence_score, mentioned_brands_json, competitors_mentioned_json, citations_json, source_domains_json, competitor_ranks_json, mention_strength, answer_type, buying_advice, parsed_at)
            VALUES (
              ${analysisId}, ${runId},
              ${brandMentioned}, ${brandRank},
              ${brandRecommended}, ${brandRecommended ? rand(0.6, 0.95) : null},
              ${sentiment}, ${rand(0.7, 0.98)},
              ${JSON.stringify(allMentionedNames)},
              ${JSON.stringify(activeComps.map(c => c.name))},
              ${JSON.stringify(citedDomains.map(s => ({ url: `https://${s.domain}/crm-software`, title: `${s.domain} - CRM Reviews` })))},
              ${JSON.stringify(citedDomains.map(s => s.domain))},
              ${JSON.stringify(competitorRanks)},
              ${brandMentioned ? (brandRecommended ? "strong" : "moderate") : "absent"},
              ${pick(["list", "prose", "comparison", "recommendation"])},
              ${prompt.commercial >= 4},
              ${batchDate.toISOString()}
            )
          `;

          // Competitor mentions (structured)
          for (const comp of activeComps) {
            const compRank = competitorRanks[comp.name] ?? null;
            const compRec = Math.random() < comp.recBase * 0.8;
            await sql`
              INSERT INTO competitor_mentions (id, analysis_id, prompt_run_id, brand_id, competitor_id, competitor_name, domain, mention_count, rank, recommended, recommendation_strength, sentiment_score, position_type)
              VALUES (
                ${uuid()}, ${analysisId}, ${runId}, ${BRAND_ID}, ${comp.id}, ${comp.name}, ${comp.domain},
                ${randInt(1, 3)}, ${compRank}, ${compRec}, ${compRec ? rand(0.5, 0.9) : null},
                ${rand(0.3, 0.8)},
                ${compRank === 1 ? "first" : compRank && compRank <= 3 ? "top_3" : "listed"}
              )
            `;
          }

          // Source appearances
          for (const s of citedDomains) {
            await sql`
              INSERT INTO source_appearances (id, prompt_run_id, brand_id, domain, url, title, source_type, position, for_brand, competitor_name, created_at)
              VALUES (
                ${uuid()}, ${runId}, ${BRAND_ID}, ${s.domain},
                ${'https://' + s.domain + '/crm-' + pick(["comparison", "reviews", "best", "alternatives"])},
                ${s.domain + ' — CRM Software Reviews'},
                ${s.type}, ${randInt(1, 10)},
                ${brandMentioned && Math.random() > 0.5},
                ${Math.random() > 0.6 ? pick(COMPETITOR_DEFS).name : null},
                ${batchDate.toISOString()}
              )
            `;
          }
        } // end sample loop
      } // end model loop
    } // end prompt loop

    // Prompt model aggregates per batch
    for (const prompt of promptIds) {
      for (const model of MODELS) {
        const base = prompt.brandWinRate * (0.8 + (1 - daysBack / 90) * 0.4);
        const mentionRate = clamp(base + rand(-0.1, 0.1), 0, 1);
        const recRate = clamp(mentionRate * 0.7 + rand(-0.05, 0.05), 0, 1);
        const avgRank = mentionRate > 0.1 ? clamp(3 - mentionRate * 2 + rand(-0.5, 0.5), 1, 8) : null;
        await sql`
          INSERT INTO prompt_model_aggregates (id, batch_id, prompt_id, provider_key, model_id, samples_run, mention_rate, recommendation_rate, avg_rank, stability_score, confidence_score)
          VALUES (
            ${uuid()}, ${batchId}, ${prompt.id}, ${model.providerKey}, ${model.modelId},
            3, ${mentionRate}, ${recRate}, ${avgRank}, ${rand(0.4, 0.95)}, ${rand(0.7, 0.98)}
          )
        `;
      }
    }

    // Prompt snapshots for this batch
    for (const prompt of promptIds) {
      const base = prompt.brandWinRate * (0.8 + (1 - daysBack / 90) * 0.4);
      const mentionRate = clamp(base + rand(-0.08, 0.08), 0, 1);
      const recRate = clamp(mentionRate * 0.7, 0, 1);
      const avgRank = mentionRate > 0.15 ? clamp(3.5 - mentionRate * 2, 1, 8) : null;
      const topComp = pick(COMPETITOR_DEFS.slice(0, 4)).name;
      await sql`
        INSERT INTO prompt_snapshots (id, brand_id, prompt_id, batch_id, date, mention_rate, recommendation_rate, avg_rank, best_rank, worst_rank, stability_score, samples_run, sov, top_competitor, sentiment_score)
        VALUES (
          ${uuid()}, ${BRAND_ID}, ${prompt.id}, ${batchId}, ${batchDate.toISOString()},
          ${mentionRate}, ${recRate}, ${avgRank},
          ${avgRank ? Math.max(1, Math.floor(avgRank - 1)) : null},
          ${avgRank ? Math.min(8, Math.ceil(avgRank + 1)) : null},
          ${rand(0.4, 0.9)}, ${MODELS.length * 3}, ${mentionRate * 0.35},
          ${topComp}, ${rand(0.1, 0.7)}
        )
      `;
    }

    // Model snapshots for this batch
    for (const model of MODELS) {
      const base = 0.42 + (1 - daysBack / 90) * 0.2;
      // Different models behave differently
      const modelBias = { openai: 0.05, anthropic: 0.02, gemini: -0.03, meta: -0.08 };
      const mentionRate = clamp(base + (modelBias[model.providerKey] || 0) + rand(-0.05, 0.05), 0, 1);
      await sql`
        INSERT INTO model_snapshots (id, brand_id, provider_key, model_id, date, mention_rate, recommendation_rate, avg_rank, stability_score, samples_run, sov, sentiment_score)
        VALUES (
          ${uuid()}, ${BRAND_ID}, ${model.providerKey}, ${model.modelId}, ${batchDate.toISOString()},
          ${mentionRate}, ${mentionRate * 0.72}, ${clamp(3.5 - mentionRate * 2, 1.2, 6.5)},
          ${rand(0.45, 0.88)}, ${promptIds.length * 3}, ${mentionRate * 0.32}, ${rand(0.1, 0.6)}
        )
      `;
    }

    // Location snapshots for this batch
    for (const loc of LOCATIONS) {
      const base = 0.42 + (1 - daysBack / 90) * 0.2;
      const locBias = { us: 0.08, gb: 0.03, de: -0.05, no: 0.02 };
      const mentionRate = clamp(base + (locBias[loc.countryCode] || 0) + rand(-0.05, 0.05), 0, 1);
      await sql`
        INSERT INTO location_snapshots (id, brand_id, country_code, date, mention_rate, recommendation_rate, avg_rank, sov, aio_presence_rate, aio_mention_rate, samples_run)
        VALUES (
          ${uuid()}, ${BRAND_ID}, ${loc.countryCode}, ${batchDate.toISOString()},
          ${mentionRate}, ${mentionRate * 0.68}, ${clamp(3.5 - mentionRate * 2, 1.2, 7)},
          ${mentionRate * 0.30}, ${rand(0.4, 0.8)}, ${rand(0.15, 0.55)}, ${promptIds.length * MODELS.length * 3}
        )
      `;
    }
  } // end batch loop

  // ─── 90-day daily visibility snapshots ────────────────────────────────────
  console.log("Creating 90-day visibility snapshots...");

  for (let day = 89; day >= 0; day--) {
    const d = daysAgo(day);
    const progress = (89 - day) / 89;
    const mentionRate = clamp(BRAND_MENTION_START + (BRAND_MENTION_END - BRAND_MENTION_START) * progress + rand(-0.03, 0.03), 0.1, 0.95);
    const recRate = clamp(mentionRate * 0.72 + rand(-0.02, 0.02), 0.05, 0.9);
    const avgRank = clamp(4.5 - mentionRate * 3 + rand(-0.2, 0.2), 1.2, 6.5);
    const sov = clamp(mentionRate * 0.35 + rand(-0.02, 0.02), 0.05, 0.6);
    const score = Math.round(mentionRate * 40 + recRate * 35 + (1 / avgRank) * 20 * 5 + rand(-2, 2));

    await sql`
      INSERT INTO visibility_snapshots (id, brand_id, date, ai_visibility_score, share_of_voice, mention_rate, average_rank, recommendation_rate, sentiment_score, prompts_run)
      VALUES (${uuid()}, ${BRAND_ID}, ${d.toISOString()}, ${clamp(score, 5, 95)}, ${sov}, ${mentionRate}, ${avgRank}, ${recRate}, ${rand(0.2, 0.7)}, ${40})
    `;
  }

  // ─── 90-day competitor snapshots ─────────────────────────────────────────
  console.log("Creating competitor snapshots...");
  for (const comp of competitorIds) {
    for (let day = 89; day >= 0; day--) {
      const d = daysAgo(day);
      const progress = (89 - day) / 89;
      // Salesforce/HubSpot slowly declining, smaller ones stable
      const trendFactor = comp.name === "Salesforce" ? -0.05 * progress
        : comp.name === "HubSpot" ? -0.02 * progress
        : comp.name === "Freshsales" ? 0.06 * progress
        : 0;
      const mentionRate = clamp(comp.mentionBase + trendFactor + rand(-0.03, 0.03), 0.05, 0.95);
      const sov = clamp(mentionRate * 0.35 + rand(-0.01, 0.01), 0.05, 0.7);
      await sql`
        INSERT INTO competitor_snapshots (id, brand_id, competitor_id, date, mention_rate, share_of_voice, avg_rank, recommendation_rate, prompts_mentioned, prompts_total)
        VALUES (${uuid()}, ${BRAND_ID}, ${comp.id}, ${d.toISOString()}, ${mentionRate}, ${sov}, ${clamp(comp.rankBase + rand(-0.3, 0.3), 1, 8)}, ${clamp(comp.recBase + rand(-0.05, 0.05), 0.05, 0.95)}, ${Math.round(mentionRate * 40)}, 40)
      `;
    }
  }

  // ─── Google AIO scans ─────────────────────────────────────────────────────
  console.log("Creating Google AIO scans...");
  const aioPrompts = promptIds.filter(p => p.index < 5 || p.intent === "buyer_intent");
  for (let i = 0; i < 30; i++) {
    const d = daysAgo(randInt(1, 89));
    const p = pick(aioPrompts);
    const hasAio = Math.random() > 0.35;
    const brandInAio = hasAio && Math.random() > 0.45;
    const loc = pick(LOCATIONS);
    await sql`
      INSERT INTO google_ai_scans (id, brand_id, organization_id, prompt_id, query, country_code, language_code, has_ai_overview, ai_overview_text, ai_overview_cited_domains, brand_in_ai_overview, brand_organic_position, organic_results, competitor_appearances, scanned_at)
      VALUES (
        ${uuid()}, ${BRAND_ID}, ${ORG_ID}, ${p.id}, ${p.text}, ${loc.countryCode}, 'en',
        ${hasAio},
        ${hasAio ? `AI Overview text for: ${p.text}. Acme CRM ${brandInAio ? "is" : "is not"} mentioned among the top CRM solutions.` : null},
        ${JSON.stringify(hasAio ? SOURCE_DOMAINS.slice(0, randInt(2,5)).map(s => ({ url: 'https://' + s.domain, domain: s.domain })) : [])},
        ${brandInAio}, ${brandInAio ? randInt(1, 8) : null},
        ${JSON.stringify(SOURCE_DOMAINS.slice(0, 8).map((s, idx) => ({ position: idx + 1, url: 'https://' + s.domain, domain: s.domain, title: s.domain + ' CRM Review', snippet: 'Top CRM software reviews' })))},
        ${JSON.stringify(COMPETITOR_DEFS.slice(0, 3).map(c => ({ domain: c.domain, position: COMPETITOR_DEFS.indexOf(c) + 1 })))},
        ${d.toISOString()}
      )
    `;
  }

  // ─── Gap records ──────────────────────────────────────────────────────────
  console.log("Creating gap records...");
  const gapDomains = [
    { domain: "reddit.com",    gapType: "ugc_gap",    sourceType: "ugc_community",         compCount: 28, brandCount: 4,  score: 88, priority: "high" },
    { domain: "g2.com",        gapType: "source_gap", sourceType: "review_site",            compCount: 22, brandCount: 8,  score: 75, priority: "high" },
    { domain: "capterra.com",  gapType: "source_gap", sourceType: "review_site",            compCount: 18, brandCount: 6,  score: 70, priority: "high" },
    { domain: "hubspot.com",   gapType: "source_gap", sourceType: "competitor_domain",      compCount: 35, brandCount: 0,  score: 95, priority: "high" },
    { domain: "salesforce.com",gapType: "source_gap", sourceType: "competitor_domain",      compCount: 40, brandCount: 0,  score: 92, priority: "high" },
    { domain: "medium.com",    gapType: "ugc_gap",    sourceType: "blog_publication",       compCount: 12, brandCount: 2,  score: 58, priority: "medium" },
    { domain: "quora.com",     gapType: "ugc_gap",    sourceType: "ugc_community",          compCount: 15, brandCount: 3,  score: 62, priority: "medium" },
    { domain: "acmecrm.com",   gapType: "owned_domain_gap", sourceType: "own_domain",       compCount: 0,  brandCount: 18, score: 45, priority: "medium" },
    { domain: "trustradius.com",gapType:"source_gap", sourceType: "review_site",            compCount: 9,  brandCount: 3,  score: 52, priority: "medium" },
    { domain: "producthunt.com",gapType:"marketplace_gap", sourceType:"marketplace_directory",compCount:8, brandCount: 1,  score: 48, priority: "medium" },
    { domain: "techcrunch.com",gapType: "source_gap", sourceType: "news_media",             compCount: 5,  brandCount: 1,  score: 35, priority: "low" },
    { domain: "linkedin.com",  gapType: "source_gap", sourceType: "social_media",           compCount: 7,  brandCount: 2,  score: 32, priority: "low" },
  ];

  for (const g of gapDomains) {
    const affectedPrompts = promptIds.filter(() => Math.random() > 0.6).map(p => p.id).slice(0, randInt(2, 8));
    const affectedComps = COMPETITOR_DEFS.filter(() => Math.random() > 0.5).map(c => c.name).slice(0, randInt(2, 5));
    await sql`
      INSERT INTO gap_records (id, brand_id, organization_id, gap_type, domain, source_type, opportunity_score, competitor_count, brand_count, affected_prompts_json, competitors_json, priority, status)
      VALUES (
        ${uuid()}, ${BRAND_ID}, ${ORG_ID}, ${g.gapType}, ${g.domain}, ${g.sourceType},
        ${g.score}, ${g.compCount}, ${g.brandCount},
        ${JSON.stringify(affectedPrompts)},
        ${JSON.stringify(affectedComps)},
        ${g.priority}, 'open'
      )
      ON CONFLICT DO NOTHING
    `;
  }

  // ─── Trend events ─────────────────────────────────────────────────────────
  console.log("Creating trend events...");
  const trendEventDefs = [
    { type: "competitor_overtook", severity: "high",   title: "Salesforce gained position in 8 prompts",  delta: 0.12 },
    { type: "mention_rate_drop",   severity: "high",   title: "Mention rate dropped 6pp this week",       delta: -0.06 },
    { type: "source_new",          severity: "info",   title: "reddit.com started appearing in answers",  delta: 0 },
    { type: "aio_appeared",        severity: "medium", title: "Google AI Overview appeared for 3 prompts",delta: 0.15 },
    { type: "mention_rate_gain",   severity: "info",   title: "Mention rate improved 8pp this month",     delta: 0.08 },
    { type: "competitor_dropped",  severity: "info",   title: "Pipedrive lost ground in comparison prompts",delta: -0.09 },
    { type: "source_new",          severity: "info",   title: "g2.com citation frequency increased 15%",  delta: 0.15 },
    { type: "prompt_unstable",     severity: "medium", title: "Comparison prompts showing high variance",  delta: 0 },
    { type: "location_shift",      severity: "medium", title: "UK visibility improved 12pp",               delta: 0.12 },
    { type: "model_bias",          severity: "medium", title: "Llama 3.3 shows lower brand mention rate",  delta: -0.15 },
    { type: "mention_rate_gain",   severity: "info",   title: "Buyer-intent prompts: mention up to 62%",  delta: 0.08 },
    { type: "competitor_overtook", severity: "high",   title: "HubSpot mentioned in 75% of discovery prompts", delta: 0.08 },
    { type: "source_lost",         severity: "medium", title: "capterra.com appearances declined 20%",    delta: -0.20 },
    { type: "aio_disappeared",     severity: "medium", title: "AI Overview stopped for 2 search-style prompts", delta: -1 },
    { type: "mention_rate_gain",   severity: "info",   title: "Overall visibility score reached 58",      delta: 0.05 },
  ];

  for (let i = 0; i < trendEventDefs.length; i++) {
    const ev = trendEventDefs[i];
    const daysBack = randInt(1, 85);
    const comp = i % 3 === 0 ? pick(competitorIds) : null;
    await sql`
      INSERT INTO trend_events (id, brand_id, organization_id, event_type, severity, title, description, entity_type, entity_name, metric_name, prev_value, curr_value, delta, competitor_id, source_domain, date)
      VALUES (
        ${uuid()}, ${BRAND_ID}, ${ORG_ID},
        ${ev.type}, ${ev.severity}, ${ev.title},
        ${ev.title + '. Detected from latest evaluation batch analysis.'},
        ${ev.type.includes('competitor') ? 'competitor' : ev.type.includes('source') || ev.type.includes('aio') ? 'source' : 'brand'},
        ${comp ? comp.name : null},
        ${ev.type.includes('mention') ? 'mention_rate' : ev.type.includes('aio') ? 'aio_presence_rate' : 'visibility_score'},
        ${rand(0.35, 0.65)}, ${rand(0.38, 0.70)}, ${ev.delta},
        ${comp ? comp.id : null},
        ${ev.type.includes('source') ? pick(SOURCE_DOMAINS).domain : null},
        ${daysAgo(daysBack).toISOString()}
      )
    `;
  }

  console.log("Seed complete.");
  console.log(`Brand ID: ${BRAND_ID}`);
  console.log(`Org ID:   ${ORG_ID}`);
  console.log(`Org slug: demo`);

  await sql.end();
}

function generateRawAnswer(promptText, brandMentioned, brandRecommended, brandRank, activeComps) {
  const compList = activeComps.slice(0, 4).map(c => c.name);
  if (!brandMentioned && compList.length === 0) {
    return `When evaluating CRM solutions for your needs, consider factors like ease of use, pricing, integrations, and support. The right choice depends heavily on your team size and specific requirements.`;
  }
  const allOptions = brandMentioned
    ? [brandRank <= 1 ? "Acme CRM" : null, ...compList].filter(Boolean)
    : compList;

  if (brandRecommended && brandRank === 1) {
    return `For the query "${promptText}", I recommend **Acme CRM** as the top choice for most teams. It offers an excellent balance of features and ease of use.\n\n**Top options:**\n1. Acme CRM — best overall for SMB/mid-market\n2. ${compList[0] || "Salesforce"} — enterprise choice\n3. ${compList[1] || "HubSpot"} — strong marketing integration\n\nAcme CRM particularly excels at pipeline management and team collaboration.`;
  }

  if (brandMentioned && brandRank && brandRank > 1) {
    return `For "${promptText}", here are the leading platforms:\n\n1. ${compList[0] || "Salesforce"}\n2. ${compList[1] || "HubSpot"}\n${brandRank <= 3 ? `3. Acme CRM\n4. ${compList[2] || "Pipedrive"}` : `3. ${compList[2] || "Pipedrive"}\n4. Acme CRM\n5. ${compList[3] || "Zoho CRM"}`}\n\nEach has distinct strengths depending on your team size and budget.`;
  }

  return `Leading CRM solutions include ${compList.join(", ")}. Each platform has different strengths — ${compList[0] || "Salesforce"} is best for enterprise, while ${compList[1] || "HubSpot"} is popular for inbound-focused teams.`;
}

main().catch((e) => {
  console.error("Seed failed:", e.message);
  process.exit(1);
});
