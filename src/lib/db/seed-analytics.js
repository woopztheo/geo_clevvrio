/**
 * Analytics seed — creates realistic 30-day data for "Acme CRM" demo.
 * Run: node --env-file=.env.local src/lib/db/seed-analytics.js
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const postgres = require("postgres");

const sql = postgres(process.env.DATABASE_URL, {
  ssl: "require",
  max: 1,
  prepare: false,
  idle_timeout: 60,
  connect_timeout: 30,
});

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const jitter = (base, range) => clamp(base + (Math.random() - 0.5) * range, 0, 1);
const daysAgo = (n) => new Date(Date.now() - n * 86400000);

const MODELS = [
  { providerKey: "openai",    modelId: "openai/gpt-4o",              name: "GPT-4o",         mentionBias:  0.10, rankBias: -0.3 },
  { providerKey: "anthropic", modelId: "anthropic/claude-opus-4",    name: "Claude Opus 4",  mentionBias:  0.03, rankBias: -0.1 },
  { providerKey: "gemini",    modelId: "google/gemini-2.5-pro",      name: "Gemini 2.5 Pro", mentionBias: -0.05, rankBias:  0.2 },
];

const COMPETITORS = {
  "Salesforce":    { base: 0.88, sov: 0.31, avgRank: 1.6, recRate: 0.74 },
  "HubSpot CRM":   { base: 0.78, sov: 0.25, avgRank: 1.9, recRate: 0.62 },
  "Pipedrive":     { base: 0.65, sov: 0.17, avgRank: 2.8, recRate: 0.48 },
  "Zoho CRM":      { base: 0.52, sov: 0.11, avgRank: 3.4, recRate: 0.38 },
  "Monday.com":    { base: 0.44, sov: 0.08, avgRank: 4.1, recRate: 0.29 },
};

const SOURCE_DOMAINS = [
  { domain: "salesforce.com",       type: "competitor_domain",       brandP: 0.08, compP: 0.80 },
  { domain: "hubspot.com",          type: "competitor_domain",       brandP: 0.08, compP: 0.70 },
  { domain: "pipedrive.com",        type: "competitor_domain",       brandP: 0.05, compP: 0.55 },
  { domain: "g2.com",               type: "review_site",             brandP: 0.55, compP: 0.75 },
  { domain: "capterra.com",         type: "review_site",             brandP: 0.45, compP: 0.68 },
  { domain: "reddit.com",           type: "ugc_community",           brandP: 0.18, compP: 0.62 },
  { domain: "forbes.com",           type: "news_media",              brandP: 0.25, compP: 0.45 },
  { domain: "techcrunch.com",       type: "news_media",              brandP: 0.22, compP: 0.38 },
  { domain: "trustpilot.com",       type: "review_site",             brandP: 0.38, compP: 0.52 },
  { domain: "softwareadvice.com",   type: "marketplace_directory",   brandP: 0.42, compP: 0.60 },
  { domain: "getapp.com",           type: "marketplace_directory",   brandP: 0.35, compP: 0.58 },
  { domain: "acme-crm.example.com", type: "own_domain",              brandP: 0.88, compP: 0.02 },
];

async function run() {
  // ─── Fetch existing org + brand ──────────────────────────────────────────────
  const [orgRow] = await sql`SELECT id FROM organizations WHERE slug = 'demo' LIMIT 1`;
  if (!orgRow) { console.error("Demo org not found. Run the basic seed first."); process.exit(1); }
  const orgId = orgRow.id;
  console.log("Org:", orgId);

  const [brandRow] = await sql`SELECT id, name FROM brands WHERE organization_id = ${orgId} AND name = 'Acme CRM' LIMIT 1`;
  if (!brandRow) { console.error("Acme CRM brand not found. Run the basic seed first."); process.exit(1); }
  const brandId = brandRow.id;
  console.log("Brand:", brandRow.name, brandId);

  // ─── Upsert providers ─────────────────────────────────────────────────────────
  await sql`INSERT INTO ai_providers (name, provider_key, active, default_model, rate_limit) VALUES
    ('Mock Provider','mock',true,'mock-v1',100),
    ('OpenAI','openai',true,'gpt-4o',60),
    ('Anthropic Claude','anthropic',true,'claude-opus-4',60),
    ('Google Gemini','gemini',true,'gemini-2.5-pro',60),
    ('Perplexity','perplexity',false,'sonar-pro',30),
    ('xAI','xai',false,'grok-3',30),
    ('Meta','meta',false,'llama-3.3-70b-instruct',30)
    ON CONFLICT (provider_key) DO UPDATE SET active = EXCLUDED.active, default_model = EXCLUDED.default_model`;

  const providers = await sql`SELECT id, provider_key FROM ai_providers`;
  const providerMap = Object.fromEntries(providers.map(p => [p.provider_key, p.id]));
  console.log("Providers:", Object.keys(providerMap).join(", "));

  // ─── Fetch competitors ────────────────────────────────────────────────────────
  const competitorRows = await sql`SELECT id, name FROM competitors WHERE brand_id = ${brandId}`;
  const competitorMap = Object.fromEntries(competitorRows.map(c => [c.name, c.id]));
  console.log("Competitors:", Object.keys(competitorMap).join(", "));

  // ─── Fetch prompts ────────────────────────────────────────────────────────────
  const promptRows = await sql`SELECT id, text FROM prompts WHERE brand_id = ${brandId} AND active = true`;
  console.log("Prompts:", promptRows.length);

  // ─── Upsert source entities ───────────────────────────────────────────────────
  console.log("Seeding source entities…");
  for (const s of SOURCE_DOMAINS) {
    const total = 25 + Math.floor(Math.random() * 30);
    const brandApps = Math.round(total * s.brandP);
    const compApps = Math.round(total * s.compP);
    await sql`
      INSERT INTO source_entities (brand_id, organization_id, domain, source_type, is_own_domain, appearance_count, brand_appearance_count, competitor_appearance_count, first_seen_at, last_seen_at)
      VALUES (${brandId}, ${orgId}, ${s.domain}, ${s.type}, ${s.type === "own_domain"}, ${total}, ${brandApps}, ${compApps}, ${daysAgo(30)}, ${daysAgo(0)})
      ON CONFLICT (brand_id, domain) DO UPDATE SET
        appearance_count = EXCLUDED.appearance_count,
        brand_appearance_count = EXCLUDED.brand_appearance_count,
        competitor_appearance_count = EXCLUDED.competitor_appearance_count,
        last_seen_at = NOW()
    `;
  }
  console.log("Source entities done.");

  // ─── Three evaluation batches ─────────────────────────────────────────────────
  const BATCH_CONFIGS = [
    { daysAgoStart: 29, daysAgoEnd: 27, brandBase: 0.54, label: "Batch 1 (Week 1)" },
    { daysAgoStart: 15, daysAgoEnd: 13, brandBase: 0.62, label: "Batch 2 (Week 3)" },
    { daysAgoStart: 2,  daysAgoEnd: 1,  brandBase: 0.68, label: "Batch 3 (Latest)" },
  ];

  for (const bc of BATCH_CONFIGS) {
    const batchStarted = daysAgo(bc.daysAgoStart);
    const batchCompleted = daysAgo(bc.daysAgoEnd);
    const totalPlanned = promptRows.length * MODELS.length * 3;

    const [batch] = await sql`
      INSERT INTO evaluation_batches (brand_id, organization_id, status, total_planned, completed_count, failed_count, samples_per_model, models_json, started_at, completed_at, summary, overall_mention_rate, overall_recommendation_rate, overall_avg_rank, share_of_ai_voice)
      VALUES (${brandId}, ${orgId}, 'completed', ${totalPlanned}, ${totalPlanned}, 0, 3,
        ${JSON.stringify(MODELS.map(m => ({ key: m.providerKey, name: m.name, modelId: m.modelId })))},
        ${batchStarted}, ${batchCompleted},
        ${"Acme CRM achieves " + Math.round(bc.brandBase * 100) + "% mention rate across 3 AI models. Salesforce leads at 88%. Strongest Acme performance on branded comparison queries."},
        ${bc.brandBase}, ${bc.brandBase * 0.68}, ${2.8 - bc.brandBase * 0.5}, ${bc.brandBase / 3.5})
      RETURNING id
    `;
    const batchId = batch.id;
    console.log(`  Created ${bc.label} (${batchId.slice(0, 8)}…) — ${totalPlanned} planned runs`);

    // ─── Prompt runs + answer analyses ─────────────────────────────────────────
    for (const prompt of promptRows) {
      for (const model of MODELS) {
        const pid = providerMap[model.providerKey];
        if (!pid) continue;

        const promptBase = jitter(bc.brandBase + model.mentionBias, 0.22);

        for (let s = 0; s < 3; s++) {
          const mentioned = Math.random() < promptBase;
          const recommended = mentioned && Math.random() < 0.72;
          const rank = mentioned ? Math.max(1, Math.round(2.5 + model.rankBias + (Math.random() - 0.5) * 2)) : null;

          const mentionedComps = Object.keys(COMPETITORS)
            .filter(name => Math.random() < COMPETITORS[name].base)
            .slice(0, 4);

          const compRanks = {};
          let nr = 1;
          for (const c of mentionedComps) {
            if (mentioned && rank === nr) nr++;
            compRanks[c] = nr++;
          }

          const pickedSrc = SOURCE_DOMAINS.filter(() => Math.random() < 0.32).slice(0, 3);
          const srcDomains = pickedSrc.map(s => s.domain);
          const sentiment = mentioned ? (Math.random() < 0.6 ? "positive" : "neutral") : "neutral";

          const runStart = new Date(batchStarted.getTime() + (promptRows.indexOf(prompt) * MODELS.length * 3 + MODELS.indexOf(model) * 3 + s) * 8000);
          const runEnd = new Date(runStart.getTime() + 1200 + Math.random() * 2800);

          const [run] = await sql`
            INSERT INTO prompt_runs (prompt_id, provider_id, model, batch_id, sample_index, status, run_started_at, run_completed_at, latency_ms, execution_country, raw_answer, normalized_answer, token_usage_json, cost_usd)
            VALUES (${prompt.id}, ${pid}, ${model.modelId}, ${batchId}, ${s}, 'completed',
              ${runStart}, ${runEnd}, ${Math.round(runEnd - runStart)}, 'us',
              ${"For " + prompt.text.slice(0, 50) + ": " + (mentioned ? `Acme CRM ranks #${rank}. ` : "") + mentionedComps.join(", ") + " also mentioned."},
              ${"For " + prompt.text.slice(0, 50) + ": " + (mentioned ? `Acme CRM ranks #${rank}. ` : "") + mentionedComps.join(", ") + " also mentioned."},
              ${JSON.stringify({ prompt: 120 + Math.round(Math.random() * 60), completion: 350 + Math.round(Math.random() * 250), total: 470 + Math.round(Math.random() * 310) })},
              ${0.002 + Math.random() * 0.006})
            RETURNING id
          `;

          await sql`
            INSERT INTO answer_analyses (prompt_run_id, brand_mentioned, brand_rank, brand_recommended, recommendation_strength, sentiment, confidence_score, mentioned_brands_json, competitors_mentioned_json, citations_json, source_domains_json, competitor_ranks_json, features_brand_json, features_competitors_json, mention_strength, answer_type, buying_advice)
            VALUES (${run.id}, ${mentioned}, ${rank}, ${recommended},
              ${recommended ? 0.6 + Math.random() * 0.4 : null},
              ${sentiment}, ${0.7 + Math.random() * 0.3},
              ${JSON.stringify(mentioned ? ["Acme CRM", ...mentionedComps] : mentionedComps)},
              ${JSON.stringify(mentionedComps)},
              ${JSON.stringify(pickedSrc.slice(0, 2).map(s => ({ url: "https://" + s.domain + "/crm", title: s.domain + " CRM" })))},
              ${JSON.stringify(srcDomains)},
              ${JSON.stringify(compRanks)},
              ${JSON.stringify(mentioned ? ["contact management", "pipeline tracking", "affordable pricing"] : [])},
              ${JSON.stringify(Object.fromEntries(mentionedComps.map(c => [c, ["enterprise features", "broad integrations"]])))},
              ${mentioned ? (rank === 1 ? "primary" : "secondary") : "none"},
              'list_with_descriptions', ${recommended})
            ON CONFLICT (prompt_run_id) DO NOTHING
          `;

          // Source appearances
          for (const src of pickedSrc) {
            const forBrand = mentioned && Math.random() < src.brandP;
            const forComp = !forBrand && mentionedComps.length > 0 && Math.random() < src.compP;
            const compName = forComp ? mentionedComps[Math.floor(Math.random() * mentionedComps.length)] : null;

            await sql`
              INSERT INTO source_appearances (prompt_run_id, brand_id, domain, url, title, source_type, position, for_brand, competitor_name)
              VALUES (${run.id}, ${brandId}, ${src.domain}, ${"https://" + src.domain + "/crm"}, ${src.domain + " — CRM"}, ${src.type}, ${pickedSrc.indexOf(src) + 1}, ${forBrand}, ${compName})
            `;
          }
        }

        // Prompt model aggregate
        const pmMention = jitter(bc.brandBase + model.mentionBias, 0.18);
        const pmRec = pmMention * jitter(0.70, 0.12);
        const pmAvgRank = clamp(2.8 + model.rankBias + (Math.random() - 0.5), 1.2, 4.5);

        await sql`
          INSERT INTO prompt_model_aggregates (batch_id, prompt_id, provider_key, model_id, samples_run, mention_rate, recommendation_rate, avg_rank, median_rank, best_rank, worst_rank, rank_variance, sentiment_dist_json, competitor_mention_counts_json, stability_score, confidence_score)
          VALUES (${batchId}, ${prompt.id}, ${model.providerKey}, ${model.modelId}, 3,
            ${pmMention}, ${pmRec}, ${pmAvgRank}, ${pmAvgRank + (Math.random() - 0.5) * 0.4},
            ${Math.max(1, Math.round(pmAvgRank - 1))}, ${Math.round(pmAvgRank + 1.5)},
            ${0.3 + Math.random() * 0.8},
            ${JSON.stringify({ positive: 2, neutral: 1 })},
            ${JSON.stringify(Object.fromEntries(Object.keys(COMPETITORS).map(c => [c, Math.round(Math.random() * 3)])))},
            ${0.65 + Math.random() * 0.3}, ${0.75 + Math.random() * 0.2})
        `;
      }
    }
    console.log(`  ${bc.label} runs complete.`);
  }

  // ─── 30-day visibility snapshots ──────────────────────────────────────────────
  console.log("Seeding visibility snapshots…");
  const existingSnaps = await sql`SELECT COUNT(*) as n FROM visibility_snapshots WHERE brand_id = ${brandId}`;
  if (parseInt(existingSnaps[0].n) < 20) {
    for (let d = 30; d >= 0; d--) {
      const t = 1 - d / 30;
      const mentionRate = clamp(0.52 + t * 0.16 + (Math.random() - 0.5) * 0.04, 0.44, 0.76);
      const recRate = mentionRate * clamp(0.68 + (Math.random() - 0.5) * 0.08, 0.58, 0.82);
      const sov = clamp(0.14 + t * 0.06 + (Math.random() - 0.5) * 0.02, 0.10, 0.24);
      const avgRank = clamp(3.2 - t * 0.6 + (Math.random() - 0.5) * 0.4, 1.8, 4.0);
      const score = clamp(mentionRate * 40 + recRate * 35 + (1 / Math.max(avgRank, 1)) * 25, 0, 100);
      await sql`
        INSERT INTO visibility_snapshots (brand_id, date, mention_rate, recommendation_rate, share_of_voice, average_rank, ai_visibility_score, sentiment_score, prompts_run)
        VALUES (${brandId}, ${daysAgo(d)}, ${mentionRate}, ${recRate}, ${sov}, ${avgRank}, ${score}, ${0.2 + t * 0.15}, ${promptRows.length * MODELS.length * 3})
      `;
    }
    console.log("Visibility snapshots done.");
  } else {
    console.log("Visibility snapshots already exist, skipping.");
  }

  // ─── 30-day competitor snapshots ──────────────────────────────────────────────
  console.log("Seeding competitor snapshots…");
  const existingCompSnaps = await sql`SELECT COUNT(*) as n FROM competitor_snapshots WHERE brand_id = ${brandId}`;
  if (parseInt(existingCompSnaps[0].n) < 50) {
    for (const [name, params] of Object.entries(COMPETITORS)) {
      const compId = competitorMap[name];
      if (!compId) continue;
      for (let d = 30; d >= 0; d--) {
        const mentionRate = clamp(params.base + (Math.random() - 0.5) * 0.06, 0.30, 0.95);
        const sov = clamp(params.sov + (Math.random() - 0.5) * 0.03, 0.04, 0.40);
        const avgRank = clamp(params.avgRank + (Math.random() - 0.5) * 0.5, 1.0, 5.0);
        const recRate = clamp(params.recRate + (Math.random() - 0.5) * 0.08, 0.20, 0.85);
        const total = promptRows.length * MODELS.length * 3;
        const mentioned = Math.round(total * mentionRate);
        await sql`
          INSERT INTO competitor_snapshots (brand_id, competitor_id, date, mention_rate, share_of_voice, avg_rank, recommendation_rate, prompts_mentioned, prompts_total)
          VALUES (${brandId}, ${compId}, ${daysAgo(d)}, ${mentionRate}, ${sov}, ${avgRank}, ${recRate}, ${mentioned}, ${total})
          ON CONFLICT DO NOTHING
        `;
      }
    }
    console.log("Competitor snapshots done.");
  } else {
    console.log("Competitor snapshots already exist, skipping.");
  }

  // ─── Gap records ──────────────────────────────────────────────────────────────
  console.log("Seeding gap records…");
  const gapData = [
    { type: "ugc_gap",           domain: "reddit.com",           srcType: "ugc_community",       score: 88, comp: 42, brand: 3,  comps: ["Salesforce","HubSpot CRM","Pipedrive"], pri: "high" },
    { type: "source_gap",        domain: "capterra.com",         srcType: "review_site",          score: 76, comp: 35, brand: 8,  comps: ["Salesforce","HubSpot CRM","Zoho CRM"], pri: "high" },
    { type: "source_gap",        domain: "g2.com",               srcType: "review_site",          score: 68, comp: 48, brand: 14, comps: ["Salesforce","HubSpot CRM","Pipedrive","Zoho CRM"], pri: "high" },
    { type: "owned_domain_gap",  domain: "acme-crm.example.com", srcType: "own_domain",           score: 55, comp: 0,  brand: 15, comps: [], pri: "medium" },
    { type: "marketplace_gap",   domain: "getapp.com",           srcType: "marketplace_directory",score: 51, comp: 28, brand: 7,  comps: ["HubSpot CRM","Pipedrive","Monday.com"], pri: "medium" },
  ];

  for (const gap of gapData) {
    await sql`
      INSERT INTO gap_records (brand_id, organization_id, gap_type, domain, source_type, opportunity_score, competitor_count, brand_count, affected_prompts_json, competitors_json, priority, status)
      VALUES (${brandId}, ${orgId}, ${gap.type}, ${gap.domain}, ${gap.srcType}, ${gap.score}, ${gap.comp}, ${gap.brand},
        ${JSON.stringify(promptRows.slice(0, 3).map(p => p.text))},
        ${JSON.stringify(gap.comps)}, ${gap.pri}, 'open')
      ON CONFLICT (brand_id, domain) DO UPDATE SET
        opportunity_score = EXCLUDED.opportunity_score,
        competitor_count = EXCLUDED.competitor_count,
        updated_at = NOW()
    `;
  }
  console.log("Gap records done.");

  // ─── Visibility events ────────────────────────────────────────────────────────
  const existingEvents = await sql`SELECT COUNT(*) as n FROM visibility_events WHERE brand_id = ${brandId}`;
  if (parseInt(existingEvents[0].n) < 3) {
    const sfId = competitorMap["Salesforce"];
    const shortlistPrompt = promptRows.find(p => p.text.includes("shortlist"));

    await sql`
      INSERT INTO visibility_events (brand_id, organization_id, event_type, severity, title, description)
      VALUES
        (${brandId}, ${orgId}, 'mention_rate_increase', 'info', 'Mention rate grew +16pp in 30 days',
         'Brand mention rate grew from 52% to 68% over 30 days, driven by buyer-intent and comparison prompts.'),
        (${brandId}, ${orgId}, 'source_new', 'info', 'New source: getapp.com',
         'getapp.com began appearing in AI answers. Competitor mentions: 28 vs brand: 7. Consider a listing.')
    `;

    if (sfId) await sql`
      INSERT INTO visibility_events (brand_id, organization_id, event_type, severity, title, description, competitor_id)
      VALUES (${brandId}, ${orgId}, 'competitor_gap_widened', 'warning', 'Salesforce widened lead on discovery prompts',
        'Salesforce mention rate 88% (+4pp) while Acme CRM is at 68%. Gap widened on discovery/category queries.', ${sfId})
    `;

    if (shortlistPrompt) await sql`
      INSERT INTO visibility_events (brand_id, organization_id, event_type, severity, title, description, prompt_id)
      VALUES (${brandId}, ${orgId}, 'prompt_volatility', 'warning', 'Shortlist prompt unstable across models',
        'GPT-4o mentions Acme CRM 89% of the time; Gemini 2.5 Pro only 44%. High model disagreement.', ${shortlistPrompt.id})
    `;
  }

  // ─── Google AI scans ──────────────────────────────────────────────────────────
  const existingScans = await sql`SELECT COUNT(*) as n FROM google_ai_scans WHERE brand_id = ${brandId}`;
  if (parseInt(existingScans[0].n) < 5) {
    const queries = [
      "best CRM for small business",
      "Salesforce alternatives for SMB",
      "CRM software comparison 2025",
      "HubSpot vs Salesforce CRM",
      "affordable CRM under 100 per month",
      "CRM that integrates with Zapier",
    ];

    for (const query of queries) {
      const hasAio = Math.random() > 0.35;
      const brandInAio = hasAio && Math.random() < 0.28;
      const brandOrganic = Math.random() < 0.4 ? Math.ceil(Math.random() * 8) : null;

      await sql`
        INSERT INTO google_ai_scans (brand_id, organization_id, query, country_code, language_code, has_ai_overview, ai_overview_text, ai_overview_cited_domains, brand_in_ai_overview, brand_organic_position, organic_results, competitor_appearances, scanned_at)
        VALUES (${brandId}, ${orgId}, ${query}, 'us', 'en', ${hasAio},
          ${hasAio ? query + " — AI overview generated by Google." : null},
          ${JSON.stringify(hasAio ? [{ url: "https://g2.com/categories/crm", domain: "g2.com", title: "Best CRM — G2" }] : [])},
          ${brandInAio}, ${brandOrganic},
          ${JSON.stringify([
            { position: 1, url: "https://salesforce.com/crm", domain: "salesforce.com", title: "Salesforce CRM", snippet: "World's #1 CRM." },
            { position: 2, url: "https://hubspot.com/crm", domain: "hubspot.com", title: "HubSpot CRM", snippet: "Free CRM for your whole team." },
            { position: 3, url: "https://g2.com/categories/crm", domain: "g2.com", title: "Best CRM 2025", snippet: "Compare top CRM platforms." },
            ...(brandOrganic ? [{ position: brandOrganic, url: "https://acme-crm.example.com", domain: "acme-crm.example.com", title: "Acme CRM", snippet: "The CRM that actually gets used." }] : []),
          ])},
          ${JSON.stringify([{ domain: "salesforce.com", position: 1 }, { domain: "hubspot.com", position: 2 }])},
          ${daysAgo(Math.floor(Math.random() * 7))})
      `;
    }
    console.log("Google AI scans done.");
  }

  // ─── Recommendations ──────────────────────────────────────────────────────────
  const existingRecs = await sql`SELECT COUNT(*) as n FROM recommendations WHERE brand_id = ${brandId}`;
  if (parseInt(existingRecs[0].n) < 3) {
    await sql`
      INSERT INTO recommendations (brand_id, title, description, recommendation_type, priority, expected_impact, evidence_json, status)
      VALUES
        (${brandId}, 'Create Acme CRM vs Salesforce comparison page', 'AI models skip Acme on 38% of comparison prompts. A /vs-salesforce page improves citation frequency.', 'comparison_page', 'high', 'High — comparison intent drives 30% of buyer-decision prompts', '["38% of comparison prompts missing Acme","Salesforce dominates at 88%"]', 'pending'),
        (${brandId}, 'Increase G2 and Capterra review volume', 'G2 and Capterra appear in 68% of AI answers for CRM queries. More reviews = more citations.', 'review_presence', 'high', 'High — review sites are top-3 cited sources', '["G2/Capterra: 68% of answers","Capterra: 35 comp vs 8 brand appearances"]', 'pending'),
        (${brandId}, 'Build Reddit presence in r/CRM and r/sales', 'Reddit appears in 29% of AI answers. 42 competitor mentions vs 3 brand mentions. Gap score: 88.', 'review_presence', 'high', 'High — UGC gap score 88/100', '["reddit.com: 42 comp vs 3 brand","Gap opportunity score: 88"]', 'pending')
    `;
    console.log("Recommendations done.");
  }

  console.log("\n✓ Analytics seed complete.");
  console.log("  Brand ID:", brandId);
  console.log("  Org slug: demo");
}

run()
  .catch(err => { console.error("Seed failed:", err.message); process.exit(1); })
  .finally(() => sql.end());
