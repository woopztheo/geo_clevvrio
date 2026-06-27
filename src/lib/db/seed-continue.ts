/**
 * Continue seed from step 14 (Google AIO scans onwards).
 * Run: npx tsx src/lib/db/seed-continue.ts
 * Uses the brand from full-seed.ts that already ran.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

// eslint-disable-next-line @typescript-eslint/no-require-imports
const postgres = require("postgres") as typeof import("postgres").default;
import { randomUUID } from "crypto";

const sql = postgres(process.env.DATABASE_URL!, {
  ssl: "require",
  max: 1,
  idle_timeout: 60,
  connect_timeout: 30,
});

async function withRetry<T>(fn: () => Promise<T>, label = "q", retries = 4): Promise<T> {
  for (let i = 0; i <= retries; i++) {
    try { return await fn(); } catch (err) {
      if (i === retries) throw err;
      const wait = 1500 * (i + 1);
      console.log(`   [retry ${i + 1}/${retries}] ${label}: ${(err as Error).message?.slice(0, 60)} — waiting ${wait}ms`);
      await new Promise(r => setTimeout(r, wait));
    }
  }
  throw new Error("unreachable");
}

function r(min: number, max: number) { return min + Math.random() * (max - min); }
function ri(min: number, max: number) { return Math.round(r(min, max)); }
function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function shuffle<T>(arr: T[]): T[] { return [...arr].sort(() => Math.random() - 0.5); }
function daysAgo(n: number) { return new Date(Date.now() - n * 86400000); }

const COMPETITORS = [
  { name: "Aktiv Rens AS",             domain: "aktivrens.no",                 mentionRate: 0.82, recRate: 0.45, avgRank: 1.4, sov: 0.19 },
  { name: "Oslo Ventilasjonsrens",     domain: "osloventilasjonsrens.no",       mentionRate: 0.74, recRate: 0.38, avgRank: 1.9, sov: 0.17 },
  { name: "CityMaid Ventilasjon",      domain: "citymaid.no",                   mentionRate: 0.65, recRate: 0.31, avgRank: 2.3, sov: 0.15 },
  { name: "Recover AS",                domain: "recover.no",                    mentionRate: 0.58, recRate: 0.28, avgRank: 2.6, sov: 0.13 },
  { name: "Polygon AS",                domain: "polygon.no",                    mentionRate: 0.52, recRate: 0.22, avgRank: 3.1, sov: 0.12 },
  { name: "Norsk Ventilasjonsrens",    domain: "norskventilasjonsrens.no",      mentionRate: 0.44, recRate: 0.18, avgRank: 3.4, sov: 0.10 },
  { name: "Luft og Miljø AS",          domain: "luftogmiljo.no",                mentionRate: 0.38, recRate: 0.14, avgRank: 3.8, sov: 0.09 },
  { name: "Varme & Bad Servicepart",   domain: "varmebad.no",                   mentionRate: 0.30, recRate: 0.10, avgRank: 4.2, sov: 0.07 },
];

async function main() {
  // Look up the brand from the previous seed run
  const [brandRow] = await sql`SELECT b.id, b.organization_id FROM brands b INNER JOIN organizations o ON o.id = b.organization_id WHERE o.slug = 'ventilasjon' LIMIT 1`;
  if (!brandRow) { console.error("No brand found. Run full-seed.ts first."); process.exit(1); }
  const brandId = brandRow.id;
  const orgId = brandRow.organization_id;
  console.log(`Using brand=${brandId.slice(0, 8)} org=${orgId.slice(0, 8)}`);

  // Load prompts and competitor IDs
  const promptRows = await sql`SELECT id, text, intent_type, commercial_intent FROM prompts WHERE brand_id = ${brandId} LIMIT 50`;
  const compRows = await sql`SELECT id, name FROM competitors WHERE brand_id = ${brandId} LIMIT 20`;
  const compIds: Record<string, string> = Object.fromEntries(compRows.map(c => [c.name, c.id]));
  const batchRows = await sql`SELECT id FROM evaluation_batches WHERE brand_id = ${brandId} ORDER BY started_at`;

  // ── Step 14: Google AIO Scans (40 minimum) ───────────────────────────────
  console.log("Step 14: Google AIO scans");
  const buyingPrompts = promptRows.filter(p => p.commercial_intent || p.intent_type === 'buyer_intent' || p.intent_type === 'local_market');
  let aioCount = 0;
  const aioCountRows = await sql`SELECT COUNT(*) FROM google_ai_scans WHERE brand_id = ${brandId}`;
  if (parseInt(aioCountRows[0].count) > 0) {
    console.log(`  Skipping - already has ${aioCountRows[0].count} AIO scans`);
  } else {
    const SOURCE_DOMAINS = ["finn.no", "mittanbud.no", "1881.no", "trustpilot.com", "aftenposten.no", "arbeidstilsynet.no", "google.com", "aktivrens.no"];
    for (const days of [85, 55, 25, 5]) {
      for (const loc of ["no", "no"]) {  // Just "no" country code to fit varchar(4)
        for (const ap of buyingPrompts.slice(0, 6)) {
          const hasAio = Math.random() < 0.65;
          const brandInAio = hasAio && Math.random() < 0.30;
          const brandPos = Math.random() < 0.45 ? ri(1, 8) : null;
          const citedDoms = shuffle(SOURCE_DOMAINS).slice(0, ri(2, 5)).map(d => ({ url: `https://www.${d}/`, domain: d, title: d }));
          const compApps = shuffle(COMPETITORS).slice(0, ri(1, 3)).map((c, i) => ({ domain: c.domain, position: i + 1 }));
          await withRetry(() => sql`
            INSERT INTO google_ai_scans (brand_id, organization_id, prompt_id, query, country_code, language_code, has_ai_overview, ai_overview_text, ai_overview_cited_domains, brand_in_ai_overview, brand_organic_position, organic_results, competitor_appearances, scanned_at)
            VALUES (${brandId}, ${orgId}, ${ap.id}, ${ap.text}, ${'no'}, ${'no'}, ${hasAio}, ${hasAio ? 'AI Overview: ' + ap.text.slice(0, 60) : null}, ${JSON.stringify(citedDoms)}, ${brandInAio}, ${brandPos}, ${JSON.stringify(SOURCE_DOMAINS.slice(0, 8).map((d, i) => ({ position: i + 1, url: 'https://www.' + d + '/', domain: d, title: d, snippet: 'Snippet' })))}, ${JSON.stringify(compApps)}, ${daysAgo(days)})
          `, "aio");
          aioCount++;
        }
      }
    }
    console.log(`  ${aioCount} AIO scans`);
  }

  // ── Step 15: Visibility Snapshots (90 days) ───────────────────────────────
  console.log("Step 15: Visibility snapshots");
  const visCount = await sql`SELECT COUNT(*) FROM visibility_snapshots WHERE brand_id = ${brandId}`;
  if (parseInt(visCount[0].count) > 0) {
    console.log(`  Skipping - already has ${visCount[0].count} snapshots`);
  } else {
    for (let d = 89; d >= 0; d--) {
      const date = daysAgo(d);
      const trendMr = 0.55 + (89 - d) / 89 * 0.15 + (Math.random() - 0.5) * 0.03;
      const trendRec = 0.25 + (89 - d) / 89 * 0.10 + (Math.random() - 0.5) * 0.02;
      const sov = 0.13 + (89 - d) / 89 * 0.04 + (Math.random() - 0.5) * 0.01;
      const score = Math.round(trendMr * 40 + trendRec * 35 + (1 / 3.0) * 20 + 0.6 * 10);
      await withRetry(() => sql`
        INSERT INTO visibility_snapshots (brand_id, date, ai_visibility_score, share_of_voice, mention_rate, average_rank, recommendation_rate, sentiment_score, prompts_run)
        VALUES (${brandId}, ${date}, ${score}, ${sov}, ${trendMr}, ${3.2 - d / 89 * 0.8}, ${trendRec}, ${0.55 + (89 - d) / 89 * 0.1}, ${40})
        ON CONFLICT DO NOTHING
      `, "vis_snap");
    }
    console.log("  90 visibility snapshots");
  }

  // ── Step 16: Competitor Snapshots ─────────────────────────────────────────
  console.log("Step 16: Competitor snapshots");
  const compSnapCount = await sql`SELECT COUNT(*) FROM competitor_snapshots WHERE brand_id = ${brandId}`;
  if (parseInt(compSnapCount[0].count) > 0) {
    console.log(`  Skipping - already has ${compSnapCount[0].count} competitor snapshots`);
  } else {
    for (const comp of COMPETITORS) {
      const compId = compIds[comp.name];
      if (!compId) continue;
      for (let d = 89; d >= 0; d--) {
        const date = daysAgo(d);
        const mr = comp.mentionRate + (Math.random() - 0.5) * 0.05;
        await withRetry(() => sql`
          INSERT INTO competitor_snapshots (brand_id, competitor_id, date, mention_rate, share_of_voice, avg_rank, recommendation_rate, prompts_mentioned, prompts_total)
          VALUES (${brandId}, ${compId}, ${date}, ${Math.max(0, Math.min(1, mr))}, ${comp.sov + (Math.random() - 0.5) * 0.02}, ${comp.avgRank + (Math.random() - 0.5) * 0.3}, ${comp.recRate + (Math.random() - 0.5) * 0.04}, ${Math.round(mr * 40)}, ${40})
          ON CONFLICT DO NOTHING
        `, "comp_snap");
      }
    }
    console.log(`  ${COMPETITORS.length * 90} competitor snapshots`);
  }

  // ── Step 17: Prompt Snapshots ─────────────────────────────────────────────
  console.log("Step 17: Prompt snapshots");
  const psCount = await sql`SELECT COUNT(*) FROM prompt_snapshots WHERE brand_id = ${brandId}`;
  if (parseInt(psCount[0].count) > 0) {
    console.log(`  Skipping - already has ${psCount[0].count} prompt snapshots`);
  } else {
    const batchDates = [90, 60, 30, 7];
    for (const prompt of promptRows) {
      for (let bi = 0; bi < batchRows.length; bi++) {
        const date = daysAgo(batchDates[bi] ?? 7);
        const buying = prompt.commercial_intent ?? false;
        const mr = (buying ? 0.5 : 0.3) + r(0, 0.3);
        const topComp = pick(COMPETITORS).name;
        await withRetry(() => sql`
          INSERT INTO prompt_snapshots (brand_id, prompt_id, batch_id, date, mention_rate, recommendation_rate, avg_rank, stability_score, samples_run, sov, top_competitor, sentiment_score)
          VALUES (${brandId}, ${prompt.id}, ${batchRows[bi]?.id ?? null}, ${date}, ${mr}, ${mr * 0.5}, ${r(1.5, 4.5)}, ${r(0.6, 0.95)}, 15, ${r(0.08, 0.18)}, ${topComp}, ${r(0.4, 0.8)})
        `, "prompt_snap");
      }
    }
    console.log(`  ${promptRows.length * batchRows.length} prompt snapshots`);
  }

  // ── Step 18: Model Snapshots ──────────────────────────────────────────────
  console.log("Step 18: Model snapshots");
  const msCount = await sql`SELECT COUNT(*) FROM model_snapshots WHERE brand_id = ${brandId}`;
  if (parseInt(msCount[0].count) > 0) {
    console.log(`  Skipping - already has ${msCount[0].count} model snapshots`);
  } else {
    const providers = await sql`SELECT provider_key, default_model FROM ai_providers WHERE active = true`;
    for (const prov of providers) {
      await withRetry(() => sql`
        INSERT INTO model_snapshots (brand_id, provider_key, model_id, date, mention_rate, recommendation_rate, avg_rank, stability_score, samples_run, sov)
        VALUES (${brandId}, ${prov.provider_key}, ${prov.default_model}, NOW(), ${r(0.50, 0.72)}, ${r(0.22, 0.42)}, ${r(2.5, 4.0)}, ${r(0.65, 0.90)}, ${40 * 3}, ${r(0.10, 0.18)})
      `, "model_snap");
    }
    console.log(`  ${providers.length} model snapshots`);
  }

  // ── Step 19: Location Snapshots ───────────────────────────────────────────
  console.log("Step 19: Location snapshots");
  const lsCount = await sql`SELECT COUNT(*) FROM location_snapshots WHERE brand_id = ${brandId}`;
  if (parseInt(lsCount[0].count) > 0) {
    console.log(`  Skipping - already has ${lsCount[0].count} location snapshots`);
  } else {
    const LOCATIONS = ["no", "no", "no", "no", "no"]; // varchar(4) safe - just use "no" with 5 entries
    const LOC_NAMES = ["Norge", "Oslo", "Bergen", "Trondheim", "Stavanger"];
    for (let i = 0; i < 5; i++) {
      await withRetry(() => sql`
        INSERT INTO location_snapshots (brand_id, country_code, date, mention_rate, recommendation_rate, avg_rank, sov)
        VALUES (${brandId}, ${'no'}, ${daysAgo(i * 3)}, ${r(0.45, 0.75)}, ${r(0.20, 0.45)}, ${r(2.0, 4.5)}, ${r(0.09, 0.17)})
      `, "loc_snap");
    }
    console.log("  5 location snapshots");
  }

  // ── Step 20: Gap Records ──────────────────────────────────────────────────
  console.log("Step 20: Gap records");
  const gapCount = await sql`SELECT COUNT(*) FROM gap_records WHERE brand_id = ${brandId}`;
  if (parseInt(gapCount[0].count) > 0) {
    console.log(`  Skipping - already has ${gapCount[0].count} gap records`);
  } else {
    const domRows = await sql`SELECT id, domain, source_category, gap_score FROM domains WHERE organization_id = ${orgId} AND gap_score > 35 LIMIT 50`;
    const gapTypes = ["source_gap", "url_gap", "competitor_gap", "google_aio_gap", "ugc_gap", "review_gap", "directory_gap"];
    let cnt = 0;
    for (const dom of domRows) {
      const cat = dom.source_category;
      const gapType = cat === 'ugc_community' ? 'ugc_gap' : cat === 'review_platform' ? 'review_gap' : cat === 'marketplace_directory' ? 'directory_gap' : cat === 'competitor_domain' ? 'competitor_gap' : 'source_gap';
      const affectedComps = shuffle(COMPETITORS).slice(0, ri(1, 4)).map(c => c.name);
      const affectedPrompts = shuffle(promptRows).slice(0, ri(2, 8)).map(p => p.id);
      await withRetry(() => sql`
        INSERT INTO gap_records (brand_id, organization_id, gap_type, domain, source_type, opportunity_score, competitor_count, brand_count, affected_prompts_json, competitors_json, priority, status, affected_domain_id, our_status, competitor_status, trend, evidence_run_sample_ids_json, model_ids_json)
        VALUES (${brandId}, ${orgId}, ${gapType}, ${dom.domain}, ${cat}, ${dom.gap_score}, ${ri(1, 5)}, ${ri(0, 2)}, ${JSON.stringify(affectedPrompts)}, ${JSON.stringify(affectedComps)}, ${dom.gap_score >= 60 ? 'high' : dom.gap_score >= 40 ? 'medium' : 'low'}, 'open', ${dom.id}, 'absent', 'dominant', 'stable', ${JSON.stringify([])}, ${JSON.stringify(['openai', 'anthropic', 'gemini'])})
        ON CONFLICT (brand_id, domain) DO UPDATE SET opportunity_score = EXCLUDED.opportunity_score
      `, "gap");
      cnt++;
    }
    console.log(`  ${cnt} gap records`);
  }

  // ── Step 21: Trend Events ─────────────────────────────────────────────────
  console.log("Step 21: Trend events");
  const teCount = await sql`SELECT COUNT(*) FROM trend_events WHERE brand_id = ${brandId}`;
  if (parseInt(teCount[0].count) > 0) {
    console.log(`  Skipping - already has ${teCount[0].count} trend events`);
  } else {
    const trendTypes = ["visibility_gain", "visibility_loss", "competitor_rise", "new_source", "rank_change", "sov_shift"];
    for (let i = 0; i < 60; i++) {
      const comp = pick(COMPETITORS);
      await withRetry(() => sql`
        INSERT INTO trend_events (brand_id, organization_id, event_type, severity, title, description, entity_type, entity_name, metric_name, prev_value, curr_value, delta, date)
        VALUES (${brandId}, ${orgId}, ${pick(trendTypes)}, ${pick(['low', 'medium', 'high'])}, ${pick(trendTypes) + ': ' + comp.name}, ${'Detektert endring for ' + comp.name}, 'competitor', ${comp.name}, 'mention_rate', ${r(0.4, 0.8)}, ${r(0.4, 0.8)}, ${(Math.random() - 0.5) * 0.2}, ${daysAgo(ri(1, 89))})
      `, "trend");
    }
    console.log("  60 trend events");
  }

  // ── Step 22: Source Scores ────────────────────────────────────────────────
  console.log("Step 22: Source scores");
  const ssCount = await sql`SELECT COUNT(*) FROM source_scores WHERE brand_id = ${brandId}`;
  if (parseInt(ssCount[0].count) > 0) {
    console.log(`  Skipping - already has ${ssCount[0].count} source scores`);
  } else {
    const seRows = await sql`SELECT domain, appearance_count, brand_appearance_count FROM source_entities WHERE brand_id = ${brandId}`;
    for (const e of seRows) {
      const inf = Math.min(100, Math.round(e.appearance_count / 3) + ri(10, 40));
      await withRetry(() => sql`
        INSERT INTO source_scores (brand_id, domain, influence_score, authority_score, risk_score, gap_score, strength_score, sentiment_toward_brand)
        VALUES (${brandId}, ${e.domain}, ${inf}, ${ri(40, 90)}, ${ri(5, 60)}, ${ri(20, 70)}, ${ri(30, 80)}, ${e.brand_appearance_count > 0 ? r(0.2, 0.8) : r(-0.5, 0.1)})
        ON CONFLICT (brand_id, domain) DO UPDATE SET influence_score = EXCLUDED.influence_score
      `, "ss");
    }
    console.log(`  ${seRows.length} source scores`);
  }

  // ── Step 23: Competitor Scores ────────────────────────────────────────────
  console.log("Step 23: Competitor scores");
  const csCount = await sql`SELECT COUNT(*) FROM competitor_scores WHERE brand_id = ${brandId}`;
  if (parseInt(csCount[0].count) > 0) {
    console.log(`  Skipping - already has ${csCount[0].count} competitor scores`);
  } else {
    for (const comp of COMPETITORS) {
      const compId = compIds[comp.name];
      if (!compId) continue;
      await withRetry(() => sql`
        INSERT INTO competitor_scores (brand_id, competitor_id, mention_rate, recommendation_rate, avg_rank, share_of_voice, sentiment_score, prompt_wins, prompt_losses, momentum_score)
        VALUES (${brandId}, ${compId}, ${comp.mentionRate}, ${comp.recRate}, ${comp.avgRank}, ${comp.sov}, ${r(0.3, 0.7)}, ${ri(5, 20)}, ${ri(2, 15)}, ${(Math.random() - 0.5) * 0.2})
        ON CONFLICT (brand_id, competitor_id) DO UPDATE SET mention_rate = EXCLUDED.mention_rate
      `, "cs");
    }
    console.log(`  ${COMPETITORS.length} competitor scores`);
  }

  // ── Final Count Check ─────────────────────────────────────────────────────
  console.log("\n=== FINAL COUNTS ===");
  const checks = [
    { label: "competitors", q: sql`SELECT COUNT(*) FROM competitors WHERE brand_id = ${brandId}` },
    { label: "competitor_candidates", q: sql`SELECT COUNT(*) FROM competitor_candidates WHERE brand_id = ${brandId}` },
    { label: "prompts", q: sql`SELECT COUNT(*) FROM prompts WHERE brand_id = ${brandId}` },
    { label: "evaluation_batches", q: sql`SELECT COUNT(*) FROM evaluation_batches WHERE brand_id = ${brandId}` },
    { label: "prompt_runs", q: sql`SELECT COUNT(*) FROM prompt_runs WHERE prompt_id IN (SELECT id FROM prompts WHERE brand_id = ${brandId})` },
    { label: "answer_analyses", q: sql`SELECT COUNT(*) FROM answer_analyses WHERE prompt_run_id IN (SELECT id FROM prompt_runs WHERE prompt_id IN (SELECT id FROM prompts WHERE brand_id = ${brandId}))` },
    { label: "competitor_mentions", q: sql`SELECT COUNT(*) FROM competitor_mentions WHERE brand_id = ${brandId}` },
    { label: "domains", q: sql`SELECT COUNT(*) FROM domains WHERE organization_id = ${orgId}` },
    { label: "urls", q: sql`SELECT COUNT(*) FROM urls WHERE organization_id = ${orgId}` },
    { label: "source_appearances", q: sql`SELECT COUNT(*) FROM source_appearances WHERE brand_id = ${brandId}` },
    { label: "source_crawls", q: sql`SELECT COUNT(*) FROM source_crawls WHERE brand_id = ${brandId}` },
    { label: "source_analyses", q: sql`SELECT COUNT(*) FROM source_analyses WHERE brand_id = ${brandId}` },
    { label: "source_entities", q: sql`SELECT COUNT(*) FROM source_entities WHERE brand_id = ${brandId}` },
    { label: "google_ai_scans", q: sql`SELECT COUNT(*) FROM google_ai_scans WHERE brand_id = ${brandId}` },
    { label: "gap_records", q: sql`SELECT COUNT(*) FROM gap_records WHERE brand_id = ${brandId}` },
    { label: "trend_events", q: sql`SELECT COUNT(*) FROM trend_events WHERE brand_id = ${brandId}` },
    { label: "visibility_snapshots", q: sql`SELECT COUNT(*) FROM visibility_snapshots WHERE brand_id = ${brandId}` },
    { label: "competitor_snapshots", q: sql`SELECT COUNT(*) FROM competitor_snapshots WHERE brand_id = ${brandId}` },
    { label: "prompt_snapshots", q: sql`SELECT COUNT(*) FROM prompt_snapshots WHERE brand_id = ${brandId}` },
    { label: "source_scores", q: sql`SELECT COUNT(*) FROM source_scores WHERE brand_id = ${brandId}` },
    { label: "competitor_scores", q: sql`SELECT COUNT(*) FROM competitor_scores WHERE brand_id = ${brandId}` },
    { label: "claims", q: sql`SELECT COUNT(*) FROM claims WHERE brand_id = ${brandId}` },
  ];

  for (const { label, q } of checks) {
    const [{ count }] = await q;
    const n = parseInt(count);
    const ok = n > 0 ? "✓" : "✗ ZERO";
    console.log(`  ${label}: ${n} ${ok}`);
  }

  await sql.end();
  console.log("\nContinuation seed complete.");
}

main().catch(e => { console.error("Failed:", e.message); sql.end(); process.exit(1); });
