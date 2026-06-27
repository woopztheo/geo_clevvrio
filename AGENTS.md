<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# clevvr.io — AI Visibility Analytics Platform

## Product direction

clevvr.io is an AI visibility analytics platform. It is **not** a recommendation tool. It does not summarize things. It measures, tracks, and reports on how brands perform in AI model answers, Google AI Overview, and search results — with KPIs, trends, competitor comparison, source intelligence, and raw evidence.

Think Peec AI, but with stronger execution, clearer dashboards, and better data architecture.

## Core data model

Data flows in one direction: prompt runs → answer analyses → aggregates → dashboard KPIs.

Every metric shown in the UI must be computed from stored rows. No invented numbers.

### Tables that matter most

- `evaluation_batches` — each time "Run all prompts" is clicked, one batch is created
- `prompt_runs` — one row per (prompt × model × sample). Has `rawAnswer`, `status`, `model`, `latencyMs`, `costUsd`
- `answer_analyses` — one row per run, has `brandMentioned`, `brandRank`, `brandRecommended`, `sentiment`, `competitorsMentionedJson`, `citationsJson`, `sourceDomainsJson`, `competitorRanksJson`
- `visibility_snapshots` — daily aggregated brand KPIs (mentionRate, recommendationRate, shareOfVoice, avgRank, aiVisibilityScore)
- `competitor_snapshots` — daily aggregated per-competitor KPIs (mentionRate, shareOfVoice, avgRank)
- `source_entities` — per-domain entity: counts appearances, brand appearances, competitor appearances, classified by type
- `source_appearances` — one row per (run × source domain). Links prompt_run to domain, URL, source type, position
- `competitor_candidates` — auto-discovered competitors waiting for approve/reject
- `gap_records` — pre-computed gap analysis: domains where competitor presence >> brand presence
- `google_ai_scans` — Brightdata SERP results per (query × country)
- `prompt_model_aggregates` — per (batch × prompt × model) aggregate metrics

### Schema change process (CRITICAL)

`drizzle-kit push` is BROKEN. ALL schema changes must be applied as direct SQL:

```
node --env-file=.env.local -e "
const postgres = require('postgres');
const sql = postgres(process.env.DATABASE_URL, { ssl: 'require' });
sql\`CREATE TABLE IF NOT EXISTS ...\`.then(() => { console.log('done'); sql.end(); });
"
```

After running SQL, update `src/lib/db/schema.ts` to match.

## Navigation (12 pages)

All brand-level pages live under `/app/[org]/brands/[brandId]/`:

1. `/` — Overview: brand KPIs + competitor SOV comparison + trend chart
2. `/prompts` — Prompt table with mention rate, rec rate, avg rank per prompt
3. `/competitors` — Competitor leaderboard with mention rate, SOV, rank, trend
4. `/sources` — Domain table with source type, appearance counts, brand vs competitor ratio
5. `/urls` — URL-level table aggregated from source_appearances
6. `/google-aio` — Google AI Overview tracking (Brightdata)
7. `/models` — Per-model breakdown table + prompt × model matrix
8. `/locations` — Per-country stats (from google_ai_scans + run country data)
9. `/trends` — Time-series charts: brand visibility, competitor SOV, source movement
10. `/gaps` — Gap analysis: sources/URLs where competitors present but brand absent
11. `/runs` — Evaluation batches + run/evidence table with raw answer drilldown
12. `/settings` — Brand settings, report configuration

Sidebar must include all 12. No "Recommendations", "Reports", or "Events" in the primary nav (these are legacy, keep routes but don't feature in sidebar).

## KPI hierarchy

Every page must show: **current value → delta vs prior period → trend direction**.

### Brand KPIs (Overview page)
- AI Visibility Score (composite)
- Mention rate
- Recommendation rate
- Share of AI Voice
- Average rank when mentioned
- Google AIO presence rate

### Competitor KPIs (Competitors page)
- Per-competitor: mention rate, SOV, avg rank, prompt wins, prompt losses
- Leaderboard sorted by SOV descending
- Delta vs prior period per competitor

### Prompt KPIs (Prompts page)
- Per-prompt: mention rate, rec rate, avg rank, stability, model agreement
- Sortable table

### Source KPIs (Sources page)
- Per-domain: total appearances, brand appearances, competitor appearances, source type
- Top cited domains
- Domain type distribution

### Gap KPIs (Gaps page)
- Gap score (0-100)
- Competitor appearance count vs brand appearance count
- Source type
- Affected prompt count

## Provider setup

### AI model runs (OpenRouter)
- Endpoint: `https://openrouter.ai/api/v1/chat/completions`
- Models: `openai/gpt-4o`, `anthropic/claude-opus-4`, `google/gemini-2.5-pro`, `meta-llama/llama-3.3-70b-instruct`, `x-ai/grok-3`
- Key: `OPENROUTER_API_KEY` in `.env.local`

### Google SERP / AI Overview (Brightdata)
- Endpoint: `POST https://api.brightdata.com/request`
- Zone: `serp_api1`
- Key: `BRIGHTDATA_API_KEY` in `.env.local`
- Limitation: AI Overview text loads via JS async — raw HTML mode gets container but not content ~70% of the time. Organic results (H3 + links) are reliable.

## Seed data

`src/lib/db/rich-seed.ts` creates realistic 30-day analytics data for "Acme CRM" brand:
- 10 prompts across intent types
- 5 competitors: Salesforce (85% mention), HubSpot (75%), Pipedrive (65%), Zoho (50%), Monday (45%)
- Brand (Acme CRM): 60% mention, trending up to 68%
- 3 evaluation batches over 30 days
- ~270 prompt runs (10 prompts × 3 models × 3 samples × 3 batches)
- 30 days of visibility_snapshots and competitor_snapshots
- 12 source entities with realistic appearances
- 5 gap records

Run: `npx tsx src/lib/db/rich-seed.ts`

## UI conventions

Design system (use exactly these):
- Font: IBM Plex Mono
- Background warm snow: `#EFEBE6`
- Main text deep charcoal: `#1E2426`
- Card background: `#FFFFFF`
- Muted text: `#6E7775`
- Light border: `#D8D3CD`
- Hover background: `#E8E4DF`
- Success green: `#1A7F5A`
- Warning amber: `#B05E00`
- Error red: `#C0392B`

No emojis. No generic empty-state cards with fake data. Dense but readable tables. Every metric drillable.

## RBAC

Every API route must call `requireBrandAccess(org, brandId, role?)` before doing anything. AuthError → 401/403 response.

## Sequence: how a run works

1. User clicks "Run all prompts" on `/runs`
2. POST `/api/.../runs/run-all` streams SSE
3. For each (prompt × model × N samples): create `prompt_runs` row, call OpenRouter, parse with `analysis.ts`, create `answer_analyses` row, upsert `source_entities`, insert `source_appearances`
4. After all runs: compute batch aggregate, save `prompt_model_aggregates`, write `visibility_snapshots`, write `competitor_snapshots`, compute gap_records, write `visibility_events` for major changes
5. SSE `done` event with aggregate stats
