/**
 * Ventilasjonsspesialisten seed — 90-day AI visibility demo data.
 * Run: npx tsx src/lib/db/ventilasjon-seed.ts
 *
 * Brand: Ventilasjonsspesialisten (Norwegian HVAC cleaning)
 * 40 prompts, 5 AI providers, 8 competitors, 3 evaluation batches (600 runs),
 * 90 days of visibility + competitor snapshots, gap records, trend events,
 * google AI scans, prompt/model/location snapshots.
 */

import { config } from "dotenv";
config({ path: ".env.local" });

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import {
  organizations,
  users,
  organizationMembers,
  brands,
  brandProfiles,
  competitors,
  promptGroups,
  prompts,
  locations,
  languages,
  aiProviders,
  evaluationBatches,
  promptRuns,
  answerAnalyses,
  sourceEntities,
  sourceAppearances,
  competitorMentions,
  promptModelAggregates,
  promptSnapshots,
  modelSnapshots,
  locationSnapshots,
  visibilitySnapshots,
  competitorSnapshots,
  gapRecords,
  googleAiScans,
  trendEvents,
  visibilityEvents,
  competitorCandidates,
} from "./schema";
import { eq, and } from "drizzle-orm";

const client = postgres(process.env.DATABASE_URL!, {
  ssl: "require",
  max: 1,
  idle_timeout: 60,
  connect_timeout: 30,
});
const db = drizzle(client, { schema });

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function withRetry<T>(fn: () => Promise<T>, label = "query", retries = 4): Promise<T> {
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries) throw err;
      const wait = 1500 * (i + 1);
      console.log(`   [retry ${i + 1}/${retries}] ${label}: ${(err as Error).message?.slice(0, 60)} — waiting ${wait}ms`);
      await new Promise(r => setTimeout(r, wait));
    }
  }
  throw new Error("unreachable");
}

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const jitter = (base: number, range: number) => clamp(base + (Math.random() - 0.5) * range, 0, 1);
const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

// ─── Provider / model config ──────────────────────────────────────────────────

const MODELS = [
  { providerKey: "openai",     modelId: "openai/gpt-4o",                       name: "OpenAI GPT-4o",        mentionBias: +0.08, rankBias: -0.3 },
  { providerKey: "anthropic",  modelId: "anthropic/claude-opus-4",              name: "Anthropic Claude",     mentionBias: +0.02, rankBias: -0.1 },
  { providerKey: "gemini",     modelId: "google/gemini-2.5-pro",                name: "Google Gemini",        mentionBias: -0.04, rankBias: +0.2 },
  { providerKey: "perplexity", modelId: "perplexity/sonar-pro",                 name: "Perplexity",           mentionBias: +0.06, rankBias: -0.2 },
  { providerKey: "meta",       modelId: "meta-llama/llama-3.3-70b-instruct",    name: "Meta Llama",           mentionBias: -0.07, rankBias: +0.3 },
];

// ─── Competitor data ──────────────────────────────────────────────────────────

interface CompetitorParams {
  name: string;
  websiteUrl: string;
  category: string;
  description: string;
  base: number;   // mention rate
  sov: number;    // share of voice
  avgRank: number;
  recRate: number;
  trend: number;  // daily drift (+/-)
}

const COMPETITOR_PARAMS: CompetitorParams[] = [
  { name: "Aktiv Rens AS",           websiteUrl: "https://www.aktivrens.no",               category: "ventilasjonsrens", description: "Profesjonell rens og vedlikehold av ventilasjonsanlegg i Østlandet.", base: 0.72, sov: 0.19, avgRank: 1.8, recRate: 0.55, trend: +0.0003 },
  { name: "Oslo Ventilasjonsrens",   websiteUrl: "https://www.osloventilasjonsrens.no",    category: "ventilasjonsrens", description: "Spesialist på ventilasjonsrens i Oslo og omegn.", base: 0.65, sov: 0.17, avgRank: 2.1, recRate: 0.48, trend: -0.0002 },
  { name: "CityMaid Ventilasjon",    websiteUrl: "https://www.citymaid.no",                category: "ventilasjonsrens", description: "Landsdekkende rengjøring og ventilasjonsservice.", base: 0.58, sov: 0.15, avgRank: 2.4, recRate: 0.42, trend: +0.0001 },
  { name: "Recover AS",              websiteUrl: "https://www.recover.no",                 category: "skadeutbedring",   description: "Skadeutbedring og teknisk service, inkl. ventilasjonsrens.", base: 0.51, sov: 0.13, avgRank: 2.8, recRate: 0.36, trend: +0.0004 },
  { name: "Polygon AS",              websiteUrl: "https://www.polygon.no",                 category: "skadeutbedring",   description: "Norges ledende selskap for skadereduksjon og teknisk service.", base: 0.47, sov: 0.12, avgRank: 3.1, recRate: 0.31, trend: -0.0001 },
  { name: "Norsk Ventilasjonsrens",  websiteUrl: "https://www.norsk-ventilasjonsrens.no",  category: "ventilasjonsrens", description: "Landsdekkende ventilasjonsrens med fokus på borettslag og sameier.", base: 0.43, sov: 0.11, avgRank: 3.4, recRate: 0.28, trend: +0.0002 },
  { name: "Luft og Miljø AS",        websiteUrl: "https://www.luftogmiljo.no",             category: "inneklima",        description: "Inneklimaspesialist med fokus på luftkvalitet og filterbytter.", base: 0.39, sov: 0.09, avgRank: 3.8, recRate: 0.24, trend: -0.0003 },
  { name: "Varme & Bad Servicepart AS", websiteUrl: "https://www.varmebad.no",             category: "rørlegger",        description: "Rørlegger og VVS-serviceselskap med ventilasjonsmontasje.", base: 0.31, sov: 0.07, avgRank: 4.2, recRate: 0.18, trend: +0.0001 },
];

// Brand base metrics
const BRAND_BASE = { mentionRate: 0.62, sov: 0.16, avgRank: 2.4, recRate: 0.38 };

// ─── Sources ──────────────────────────────────────────────────────────────────

interface SourceDef {
  domain: string;
  type: string;
  brandP: number;
  compP: number;
  isOwn: boolean;
  urls: string[];
}

const SOURCES: SourceDef[] = [
  // Own domain
  { domain: "ventilasjonsspesialisten.no", type: "own_domain",         brandP: 0.95, compP: 0.03, isOwn: true,  urls: ["https://www.ventilasjonsspesialisten.no/", "https://www.ventilasjonsspesialisten.no/tjenester/", "https://www.ventilasjonsspesialisten.no/priser/"] },
  // Competitor domains
  { domain: "aktivrens.no",                type: "competitor_domain",   brandP: 0.04, compP: 0.88, isOwn: false, urls: ["https://www.aktivrens.no/ventilasjonsrens/", "https://www.aktivrens.no/"] },
  { domain: "osloventilasjonsrens.no",     type: "competitor_domain",   brandP: 0.03, compP: 0.80, isOwn: false, urls: ["https://www.osloventilasjonsrens.no/"] },
  { domain: "citymaid.no",                 type: "competitor_domain",   brandP: 0.02, compP: 0.74, isOwn: false, urls: ["https://www.citymaid.no/ventilasjon/"] },
  { domain: "recover.no",                  type: "competitor_domain",   brandP: 0.02, compP: 0.68, isOwn: false, urls: ["https://www.recover.no/tjenester/"] },
  { domain: "polygon.no",                  type: "competitor_domain",   brandP: 0.02, compP: 0.62, isOwn: false, urls: ["https://www.polygon.no/"] },
  { domain: "norsk-ventilasjonsrens.no",   type: "competitor_domain",   brandP: 0.02, compP: 0.55, isOwn: false, urls: ["https://www.norsk-ventilasjonsrens.no/"] },
  { domain: "luftogmiljo.no",              type: "competitor_domain",   brandP: 0.01, compP: 0.48, isOwn: false, urls: ["https://www.luftogmiljo.no/"] },
  { domain: "varmebad.no",                 type: "competitor_domain",   brandP: 0.01, compP: 0.40, isOwn: false, urls: ["https://www.varmebad.no/"] },
  // Directories
  { domain: "finn.no",                     type: "directory",           brandP: 0.42, compP: 0.70, isOwn: false, urls: ["https://www.finn.no/tjenester/hjem-og-hage/ventilasjonsrens", "https://www.finn.no/tjenester/haandverker/"] },
  { domain: "mittanbud.no",                type: "directory",           brandP: 0.55, compP: 0.72, isOwn: false, urls: ["https://www.mittanbud.no/tjenester/ventilasjonsrens", "https://www.mittanbud.no/oppdrag/oslo/"] },
  { domain: "gulesider.no",                type: "directory",           brandP: 0.45, compP: 0.68, isOwn: false, urls: ["https://www.gulesider.no/finn/ventilasjonsrens"] },
  { domain: "proff.no",                    type: "directory",           brandP: 0.35, compP: 0.62, isOwn: false, urls: ["https://www.proff.no/bransje/ventilasjonsrens/"] },
  { domain: "1881.no",                     type: "directory",           brandP: 0.30, compP: 0.55, isOwn: false, urls: ["https://www.1881.no/finn/ventilasjonsrens/"] },
  { domain: "fagmiljoe.no",                type: "directory",           brandP: 0.28, compP: 0.52, isOwn: false, urls: ["https://www.fagmiljoe.no/ventilasjon/"] },
  { domain: "byggfakta.no",                type: "directory",           brandP: 0.25, compP: 0.50, isOwn: false, urls: ["https://www.byggfakta.no/produkter/ventilasjon/"] },
  { domain: "husguiden.no",                type: "directory",           brandP: 0.22, compP: 0.45, isOwn: false, urls: ["https://www.husguiden.no/ventilasjonsrens/"] },
  { domain: "rorleggerguide.no",           type: "directory",           brandP: 0.15, compP: 0.32, isOwn: false, urls: ["https://www.rorleggerguide.no/ventilasjon/"] },
  { domain: "varmesentral.no",             type: "directory",           brandP: 0.10, compP: 0.22, isOwn: false, urls: ["https://www.varmesentral.no/"] },
  // Review sites
  { domain: "trustpilot.com",              type: "review_site",         brandP: 0.38, compP: 0.65, isOwn: false, urls: ["https://www.trustpilot.com/review/ventilasjonsspesialisten.no", "https://www.trustpilot.com/categories/hvac_cleaning"] },
  { domain: "yelp.com",                    type: "review_site",         brandP: 0.15, compP: 0.35, isOwn: false, urls: ["https://www.yelp.com/search?find_desc=ventilasjonsrens"] },
  // UGC/Community
  { domain: "boligeier.no",                type: "ugc_community",       brandP: 0.22, compP: 0.48, isOwn: false, urls: ["https://www.boligeier.no/forum/ventilasjon/", "https://www.boligeier.no/artikler/ventilasjonsrens/"] },
  { domain: "huseierne.no",                type: "ugc_community",       brandP: 0.18, compP: 0.42, isOwn: false, urls: ["https://www.huseierne.no/rad-og-veiledning/ventilasjon/"] },
  { domain: "diskusjon.no",                type: "ugc_community",       brandP: 0.15, compP: 0.38, isOwn: false, urls: ["https://www.diskusjon.no/topic/ventilasjonsrens/", "https://www.diskusjon.no/inneklima/"] },
  { domain: "boligmappa.no",               type: "ugc_community",       brandP: 0.20, compP: 0.42, isOwn: false, urls: ["https://www.boligmappa.no/"] },
  { domain: "reddit.com",                  type: "ugc_community",       brandP: 0.12, compP: 0.35, isOwn: false, urls: ["https://www.reddit.com/r/norge/comments/ventilasjonsrens/", "https://www.reddit.com/r/bolig/"] },
  { domain: "foreldrehverdag.no",          type: "ugc_community",       brandP: 0.10, compP: 0.28, isOwn: false, urls: ["https://www.foreldrehverdag.no/inneklima/"] },
  { domain: "nabolaget.no",               type: "ugc_community",       brandP: 0.12, compP: 0.30, isOwn: false, urls: ["https://www.nabolaget.no/"] },
  { domain: "byggebolig.no",               type: "ugc_community",       brandP: 0.15, compP: 0.35, isOwn: false, urls: ["https://www.byggebolig.no/forum/ventilasjon/"] },
  { domain: "hjemmefiks.no",               type: "ugc_community",       brandP: 0.12, compP: 0.28, isOwn: false, urls: ["https://www.hjemmefiks.no/ventilasjon/"] },
  { domain: "ventilasjonsforum.no",        type: "ugc_community",       brandP: 0.18, compP: 0.32, isOwn: false, urls: ["https://www.ventilasjonsforum.no/forum/", "https://www.ventilasjonsforum.no/artikler/"] },
  // News/Media
  { domain: "aftenposten.no",              type: "news_media",          brandP: 0.20, compP: 0.38, isOwn: false, urls: ["https://www.aftenposten.no/forbruker/i/inneklima/"] },
  { domain: "dagbladet.no",                type: "news_media",          brandP: 0.18, compP: 0.35, isOwn: false, urls: ["https://www.dagbladet.no/nyheter/inneklima/"] },
  { domain: "vg.no",                       type: "news_media",          brandP: 0.15, compP: 0.30, isOwn: false, urls: ["https://www.vg.no/forbruker/bolig/"] },
  { domain: "nrk.no",                      type: "news_media",          brandP: 0.10, compP: 0.25, isOwn: false, urls: ["https://www.nrk.no/norge/inneklima-1"] },
  { domain: "bt.no",                       type: "news_media",          brandP: 0.08, compP: 0.20, isOwn: false, urls: ["https://www.bt.no/forbruker/"] },
  { domain: "adresseavisen.no",            type: "news_media",          brandP: 0.05, compP: 0.15, isOwn: false, urls: ["https://www.adresseavisen.no/"] },
  { domain: "tu.no",                       type: "news_media",          brandP: 0.08, compP: 0.15, isOwn: false, urls: ["https://www.tu.no/artikler/ventilasjon/"] },
  { domain: "tekniskeblad.no",             type: "news_media",          brandP: 0.06, compP: 0.14, isOwn: false, urls: ["https://www.tekniskeblad.no/ventilasjon/"] },
  { domain: "dn.no",                       type: "news_media",          brandP: 0.05, compP: 0.12, isOwn: false, urls: ["https://www.dn.no/"] },
  { domain: "e24.no",                      type: "news_media",          brandP: 0.04, compP: 0.12, isOwn: false, urls: ["https://e24.no/"] },
  // Corporate/Reference
  { domain: "arbeidstilsynet.no",          type: "corporate",           brandP: 0.08, compP: 0.15, isOwn: false, urls: ["https://www.arbeidstilsynet.no/tema/inneklima/"] },
  { domain: "naaf.no",                     type: "corporate",           brandP: 0.12, compP: 0.18, isOwn: false, urls: ["https://www.naaf.no/rad-og-informasjon/inneklima/"] },
  { domain: "dibk.no",                     type: "corporate",           brandP: 0.06, compP: 0.12, isOwn: false, urls: ["https://dibk.no/regelverk/bygningsteknisk/"] },
  { domain: "folkehelseinstituttet.no",    type: "corporate",           brandP: 0.07, compP: 0.10, isOwn: false, urls: ["https://www.fhi.no/ml/miljo/inneklima/"] },
  { domain: "nelfo.no",                    type: "corporate",           brandP: 0.10, compP: 0.15, isOwn: false, urls: ["https://www.nelfo.no/ventilasjon/"] },
  { domain: "sintef.no",                   type: "corporate",           brandP: 0.08, compP: 0.12, isOwn: false, urls: ["https://www.sintef.no/prosjekter/inneklima/"] },
  { domain: "innemiljo.no",                type: "corporate",           brandP: 0.15, compP: 0.20, isOwn: false, urls: ["https://www.innemiljo.no/ventilasjonsrens/"] },
  { domain: "luftkvalitet.no",             type: "corporate",           brandP: 0.12, compP: 0.18, isOwn: false, urls: ["https://www.luftkvalitet.no/"] },
  { domain: "ventilasjonsnorge.no",        type: "corporate",           brandP: 0.18, compP: 0.25, isOwn: false, urls: ["https://www.ventilasjonsnorge.no/om-bransjen/"] },
  { domain: "standard.no",                 type: "corporate",           brandP: 0.05, compP: 0.08, isOwn: false, urls: ["https://www.standard.no/fagomraader/byggevarer/ventilasjon/"] },
];

// ─── Prompt answer generation ─────────────────────────────────────────────────

function generateNorwegianAnswer(
  promptText: string,
  brandMentioned: boolean,
  brandRank: number | null,
  mentionedCompetitors: string[],
  providerKey: string,
): string {
  const isLong = providerKey === "openai"; // OpenAI gives longer answers
  const isShort = providerKey === "gemini"; // Gemini gives shorter answers

  const intro = `Når det gjelder «${promptText.slice(0, 60)}», er det flere aktører som skiller seg ut:\n\n`;

  const compEntries: Record<string, string> = {
    "Aktiv Rens AS":           "Profesjonell ventilasjonsrens med lang erfaring i Østlandsregionen. Sertifiserte teknikere og dokumenterte metoder.",
    "Oslo Ventilasjonsrens":   "Spesialist på bolig- og næringsbygg i Oslo. Rask respons og konkurransedyktige priser.",
    "CityMaid Ventilasjon":    "Landsdekkende selskap med standardisert service og god tilgjengelighet.",
    "Recover AS":              "Spesialisert på skadeutbedring og teknisk service, inkludert ventilasjonsrens etter vannskader.",
    "Polygon AS":              "Norges ledende skadereduksjonsselskap med bred teknisk kompetanse og nasjonal dekning.",
    "Norsk Ventilasjonsrens":  "Fokus på borettslag og sameier. Tilbyr rammeavtaler og regelmessig vedlikehold.",
    "Luft og Miljø AS":        "Inneklimaspesialist med vekt på luftkvalitetsanalyser og filteroptimalisering.",
    "Varme & Bad Servicepart AS": "VVS-serviceselskap med ventilasjonsmontasje og -service som tilleggstjeneste.",
  };

  const brandEntry = "**Ventilasjonsspesialisten** er en ledende norsk spesialist på profesjonell ventilasjonsrens for borettslag, sameier, private boliger og næringsbygg. De tilbyr grundig dokumentasjon og bruker godkjente metoder etter norsk standard.";

  const lines: string[] = [];

  // Build ranked list with all mentioned entities
  const allEntities: { rank: number; name: string; isBrand: boolean }[] = [];

  for (const comp of mentionedCompetitors) {
    const compRankGuess = mentionedCompetitors.indexOf(comp) + 1;
    const rank = (brandMentioned && brandRank && brandRank <= compRankGuess) ? compRankGuess + 1 : compRankGuess;
    allEntities.push({ rank, name: comp, isBrand: false });
  }

  if (brandMentioned && brandRank) {
    allEntities.push({ rank: brandRank, name: "Ventilasjonsspesialisten", isBrand: true });
  }

  allEntities.sort((a, b) => a.rank - b.rank);

  for (const entity of allEntities.slice(0, isShort ? 3 : 5)) {
    if (entity.isBrand) {
      lines.push(`${entity.rank}. ${brandEntry}`);
    } else {
      const desc = compEntries[entity.name] ?? "Etablert aktør med god bransjekunnskap.";
      lines.push(`${entity.rank}. **${entity.name}** — ${desc}`);
    }
  }

  const priceLine = isShort
    ? ""
    : "\n\nPrisnivå for en standard 3-roms leilighet er typisk **2 500–5 000 kr**, avhengig av anleggets størrelse og tilstand.";

  const conclusionLong = "\n\nFor borettslag og sameier anbefales det å innhente minst tre tilbud og sjekke at firmaet kan dokumentere arbeidet med rapport og bilder. Spør alltid om referanser fra tilsvarende oppdrag.";
  const conclusionShort = "\n\nSjekk referanser og be om skriftlig dokumentasjon etter jobben.";

  return intro + lines.join("\n\n") + priceLine + (isLong ? conclusionLong : conclusionShort);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function seed() {
  console.log("=== Ventilasjonsspesialisten seed starting ===\n");

  // ── 1. AI Providers ──────────────────────────────────────────────────────────
  console.log("[1/16] Upserting AI providers...");
  // Insert each provider individually so onConflictDoNothing targets the unique constraint
  const providerDefs = [
    { name: "Mock Provider",    providerKey: "mock"       as const, active: false, defaultModel: "mock-v1",               rateLimit: 100 },
    { name: "OpenAI GPT-4o",   providerKey: "openai"     as const, active: true,  defaultModel: "gpt-4o",                rateLimit: 60  },
    { name: "Anthropic Claude", providerKey: "anthropic"  as const, active: true,  defaultModel: "claude-opus-4",         rateLimit: 60  },
    { name: "Google Gemini",    providerKey: "gemini"     as const, active: true,  defaultModel: "gemini-2.5-pro",        rateLimit: 60  },
    { name: "Perplexity",       providerKey: "perplexity" as const, active: true,  defaultModel: "sonar-pro",             rateLimit: 30  },
    { name: "xAI Grok",         providerKey: "xai"        as const, active: false, defaultModel: "grok-3",                rateLimit: 30  },
    { name: "Meta Llama",       providerKey: "meta"       as const, active: true,  defaultModel: "llama-3.3-70b-instruct",rateLimit: 30  },
  ];
  for (const p of providerDefs) {
    await db.insert(aiProviders).values(p).onConflictDoNothing({ target: aiProviders.providerKey });
  }

  const providerRows = await db.query.aiProviders.findMany();
  const providerMap = Object.fromEntries(providerRows.map((p) => [p.providerKey, p.id]));

  // ── 2. Look up user by email ──────────────────────────────────────────────────
  console.log("[2/16] Looking up user theo@woopz.no...");
  const userRow = await db.query.users.findFirst({ where: eq(users.email, "theo@woopz.no") });
  if (!userRow) {
    console.error("\nUser theo@woopz.no not found in the users table.");
    console.error("To create this user, log in to the app at least once with that email address via Supabase Auth.");
    console.error("Then re-run: npx tsx src/lib/db/ventilasjon-seed.ts");
    process.exit(1);
  }
  console.log(`   Found user: ${userRow.name ?? userRow.email} (${userRow.id})`);

  // ── 3. Organization ──────────────────────────────────────────────────────────
  console.log("[3/16] Upserting organization...");
  const [orgInserted] = await db.insert(organizations).values({
    name: "Ventilasjon Demo",
    slug: "ventilasjon",
    plan: "agency",
    promptRunsLimit: 10000,
    brandsLimit: 5,
    competitorsLimit: 20,
    seatsLimit: 10,
  }).returning().onConflictDoNothing();

  const orgRow = orgInserted ?? await db.query.organizations.findFirst({
    where: eq(organizations.slug, "ventilasjon"),
  });
  if (!orgRow) throw new Error("Could not find or create ventilasjon org");
  console.log(`   Org: ${orgRow.name} (${orgRow.id})`);

  // ── 4. Org membership ────────────────────────────────────────────────────────
  await db.insert(organizationMembers).values({
    organizationId: orgRow.id,
    userId: userRow.id,
    role: "owner",
  }).onConflictDoNothing();

  // ── 5. Brand ─────────────────────────────────────────────────────────────────
  console.log("[4/16] Upserting brand...");
  const [brandInserted] = await db.insert(brands).values({
    organizationId: orgRow.id,
    name: "Ventilasjonsspesialisten",
    websiteUrl: "https://www.ventilasjonsspesialisten.no/",
    description: "Ledende spesialist på profesjonell ventilasjonsrens og HVAC-service i Norge. Betjener borettslag, sameier, private boliger og næringsbygg.",
    primaryCategory: "Ventilasjonsrens / HVAC-rens / Inneklima",
    defaultLanguage: "no",
    defaultLocation: "NO",
    active: true,
  }).returning().onConflictDoNothing();

  const brandRow = brandInserted ?? await db.query.brands.findFirst({
    where: and(eq(brands.organizationId, orgRow.id), eq(brands.name, "Ventilasjonsspesialisten")),
  });
  if (!brandRow) throw new Error("Could not find or create brand");
  console.log(`   Brand: ${brandRow.name} (${brandRow.id})`);

  // ── 6. Brand profile ─────────────────────────────────────────────────────────
  await db.insert(brandProfiles).values({
    brandId: brandRow.id,
    crawlStatus: "done",
    crawlSummary: "Ventilasjonsspesialisten er Norges ledende spesialist på profesjonell ventilasjonsrens og HVAC-service. Selskapet betjener borettslag, sameier, private boliger og næringsbygg over hele landet. Nøkkeltjenester: rens av balansert ventilasjon, kjøkkenventilasjon for restauranter, industriell ventilasjonsrens, filterbytte og vedlikeholdsavtaler. Sertifiserte teknikere, dokumenterte metoder, skriftlig rapport med bilder etter hvert oppdrag. Priser fra 2 500 kr for standard leilighet.",
    featuresJson: ["Rens av balansert ventilasjon", "Kjøkkenventilasjon for restaurant", "Industriell ventilasjonsrens", "Filterbytte og vedlikehold", "Dokumentert rapport med bilder", "Rammeavtaler for borettslag", "Akutt-service", "Nasjonal dekning"],
    personasJson: ["Styreledere i borettslag", "Forretningsførere i sameier", "Privatpersoner med dårlig inneklima", "Restauranteiere", "Facility managers i næringsbygg", "Eiendomsforvaltere"],
    positioningJson: { tagline: "Norges ventilasjonsrens-spesialist", usp: "Dokumentert rens, sertifiserte teknikere, nasjonal dekning" },
    verifiedClaimsJson: ["Priser fra 2 500 kr for standard leilighet", "Sertifiserte teknikere", "Skriftlig rapport og bilder etter oppdrag", "Rammeavtaler for borettslag og sameier", "Nasjonal dekning"],
    lastCrawledAt: new Date(),
  }).onConflictDoNothing();

  // ── 7. Competitors ───────────────────────────────────────────────────────────
  console.log("[5/16] Upserting competitors...");
  for (const c of COMPETITOR_PARAMS) {
    await db.insert(competitors).values({
      brandId: brandRow.id,
      name: c.name,
      websiteUrl: c.websiteUrl,
      category: c.category,
      description: c.description,
      active: true,
    }).onConflictDoNothing();
  }

  const competitorRows = await db.query.competitors.findMany({
    where: eq(competitors.brandId, brandRow.id),
  });
  const competitorMap = Object.fromEntries(competitorRows.map((c) => [c.name, c]));
  console.log(`   ${competitorRows.length} competitors`);

  // ── 8. Locations ─────────────────────────────────────────────────────────────
  console.log("[6/16] Upserting locations...");
  const locationDefs = [
    { name: "Norway",     countryCode: "NO", region: null,          city: null,         locale: "no", timezone: "Europe/Oslo", mentionMult: 1.00 },
    { name: "Oslo",       countryCode: "NO", region: "Østlandet",   city: "Oslo",       locale: "no", timezone: "Europe/Oslo", mentionMult: 1.08 },
    { name: "Bergen",     countryCode: "NO", region: "Vestlandet",  city: "Bergen",     locale: "no", timezone: "Europe/Oslo", mentionMult: 0.97 },
    { name: "Trondheim",  countryCode: "NO", region: "Midt-Norge",  city: "Trondheim",  locale: "no", timezone: "Europe/Oslo", mentionMult: 0.91 },
    { name: "Stavanger",  countryCode: "NO", region: "Rogaland",    city: "Stavanger",  locale: "no", timezone: "Europe/Oslo", mentionMult: 0.94 },
  ];

  const locationIds: Record<string, string> = {};
  for (const loc of locationDefs) {
    const [inserted] = await db.insert(locations).values({
      organizationId: orgRow.id,
      name: loc.name,
      countryCode: loc.countryCode,
      region: loc.region ?? undefined,
      city: loc.city ?? undefined,
      locale: loc.locale,
      timezone: loc.timezone,
    }).returning().onConflictDoNothing();
    if (inserted) {
      locationIds[loc.name] = inserted.id;
    }
  }

  // Fetch any that already existed
  const existingLocations = await db.query.locations.findMany({
    where: eq(locations.organizationId, orgRow.id),
  });
  for (const loc of existingLocations) {
    locationIds[loc.name] = loc.id;
  }

  // ── 9. Languages ─────────────────────────────────────────────────────────────
  await db.insert(languages).values([
    { organizationId: orgRow.id, code: "no", name: "Norsk",   enabled: true },
    { organizationId: orgRow.id, code: "en", name: "English", enabled: true },
  ]).onConflictDoNothing();

  // ── 10. Prompt Groups + Prompts ───────────────────────────────────────────────
  console.log("[7/16] Creating prompt groups and prompts...");

  const groupDefs = [
    { name: "Oppdagelse",           description: "Lokale og generelle søk etter ventilasjonsrenstjenester", priority: 1 },
    { name: "Pris og Verdi",        description: "Prisorienterte søk og verdiforklaring", priority: 2 },
    { name: "Sammenligning",        description: "Sammenligningssøk mellom firmaer", priority: 3 },
    { name: "Problem og Behov",     description: "Problembaserte søk relatert til inneklima og ventilasjon", priority: 4 },
    { name: "Kjøpsintensjon",       description: "Høy kommersiell intensjon — klar til å bestille", priority: 5 },
    { name: "Segment og Bransje",   description: "Segmentspesifikke søk: borettslag, restaurant, bedrift", priority: 6 },
    { name: "Teknisk Service",      description: "Tekniske søk om ventilasjonstyper og -service", priority: 7 },
    { name: "Merkenøytralt",        description: "Direkte merkesøk og omdømmerelaterte søk", priority: 8 },
  ];

  const groupIds: Record<string, string> = {};
  for (const g of groupDefs) {
    const [inserted] = await db.insert(promptGroups).values({
      brandId: brandRow.id,
      name: g.name,
      description: g.description,
      priority: g.priority,
    }).returning().onConflictDoNothing();
    if (inserted) {
      groupIds[g.name] = inserted.id;
    }
  }

  // Fetch existing groups
  const existingGroups = await db.query.promptGroups.findMany({
    where: eq(promptGroups.brandId, brandRow.id),
  });
  for (const g of existingGroups) {
    groupIds[g.name] = g.id;
  }

  type PromptDef = {
    text: string;
    group: string;
    intent: string;
    brandAgnostic: boolean;
    commercial: number;
    googleStyle: boolean;
    funnel: string;
    priority: number;
  };

  const promptDefs: PromptDef[] = [
    // Oppdagelse
    { text: "beste ventilasjonsrens i Oslo",             group: "Oppdagelse",        intent: "local_market",          brandAgnostic: false, commercial: 4, googleStyle: true,  funnel: "decision",      priority: 5 },
    { text: "hvem renser ventilasjon i Norge",           group: "Oppdagelse",        intent: "discovery",             brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    { text: "ventilasjonsrens firma nær meg",            group: "Oppdagelse",        intent: "local_market",          brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 4 },
    { text: "ventilasjonsrens Bergen",                   group: "Oppdagelse",        intent: "local_market",          brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 4 },
    { text: "ventilasjonsrens Trondheim",                group: "Oppdagelse",        intent: "local_market",          brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 4 },
    { text: "ventilasjonsrens Stavanger",                group: "Oppdagelse",        intent: "local_market",          brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 4 },
    { text: "ventilasjonsrens Oslo",                     group: "Oppdagelse",        intent: "local_market",          brandAgnostic: true,  commercial: 4, googleStyle: true,  funnel: "consideration", priority: 5 },
    { text: "HVAC rens tjeneste Norge",                  group: "Oppdagelse",        intent: "category",              brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    // Pris og Verdi
    { text: "hva koster rens av ventilasjon",            group: "Pris og Verdi",     intent: "pricing_value",         brandAgnostic: true,  commercial: 3, googleStyle: false, funnel: "consideration", priority: 4 },
    { text: "ventilasjonsrens pris",                     group: "Pris og Verdi",     intent: "pricing_value",         brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 4 },
    { text: "tilbud på ventilasjonsrens",                group: "Pris og Verdi",     intent: "pricing_value",         brandAgnostic: true,  commercial: 4, googleStyle: false, funnel: "decision",      priority: 4 },
    { text: "ventilasjonsrens pris per time",            group: "Pris og Verdi",     intent: "pricing_value",         brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 3 },
    // Sammenligning
    { text: "beste firma for ventilasjonsrens",          group: "Sammenligning",     intent: "comparison",            brandAgnostic: true,  commercial: 4, googleStyle: false, funnel: "decision",      priority: 5 },
    { text: "sammenlign ventilasjonsrens firmaer",       group: "Sammenligning",     intent: "comparison",            brandAgnostic: true,  commercial: 3, googleStyle: false, funnel: "decision",      priority: 4 },
    { text: "ventilasjonsrens anbefaling",               group: "Sammenligning",     intent: "comparison",            brandAgnostic: true,  commercial: 4, googleStyle: false, funnel: "decision",      priority: 5 },
    { text: "hvem er best på ventilasjonsrens i Norge",  group: "Sammenligning",     intent: "comparison",            brandAgnostic: true,  commercial: 3, googleStyle: false, funnel: "decision",      priority: 4 },
    // Problem og Behov
    { text: "dårlig luft inne hva kan jeg gjøre",        group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    { text: "støv fra ventilasjon løsning",              group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    { text: "støyende ventilasjon hva gjøre",            group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    { text: "når bør man rense ventilasjonen",           group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    { text: "tegn på at ventilasjonen trenger rens",     group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    { text: "mugg i ventilasjon løsning",                group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 2, googleStyle: false, funnel: "awareness",     priority: 3 },
    { text: "ventilasjon lukter vondt",                  group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 2, googleStyle: true,  funnel: "awareness",     priority: 3 },
    { text: "dårlig inneklima symptomer årsaker",        group: "Problem og Behov",  intent: "problem_based",         brandAgnostic: true,  commercial: 1, googleStyle: false, funnel: "awareness",     priority: 2 },
    // Kjøpsintensjon
    { text: "bestille ventilasjonsrens online",          group: "Kjøpsintensjon",    intent: "buyer_intent",          brandAgnostic: false, commercial: 5, googleStyle: false, funnel: "decision",      priority: 5 },
    { text: "book ventilasjonsrens time",                group: "Kjøpsintensjon",    intent: "buyer_intent",          brandAgnostic: false, commercial: 5, googleStyle: false, funnel: "decision",      priority: 5 },
    { text: "rask ventilasjonsrens Oslo snarlig",        group: "Kjøpsintensjon",    intent: "buyer_intent",          brandAgnostic: false, commercial: 5, googleStyle: false, funnel: "decision",      priority: 5 },
    { text: "akutt ventilasjonsrens hjelp",              group: "Kjøpsintensjon",    intent: "buyer_intent",          brandAgnostic: false, commercial: 4, googleStyle: false, funnel: "decision",      priority: 4 },
    // Segment og Bransje
    { text: "ventilasjonsrens borettslag",               group: "Segment og Bransje", intent: "local_market",         brandAgnostic: true,  commercial: 4, googleStyle: false, funnel: "consideration", priority: 5 },
    { text: "ventilasjonsrens sameie pris",              group: "Segment og Bransje", intent: "local_market",         brandAgnostic: true,  commercial: 4, googleStyle: true,  funnel: "consideration", priority: 4 },
    { text: "rens av ventilasjon leilighet",             group: "Segment og Bransje", intent: "local_market",         brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 3 },
    { text: "ventilasjonsrens bedrift kontor",           group: "Segment og Bransje", intent: "local_market",         brandAgnostic: true,  commercial: 4, googleStyle: false, funnel: "consideration", priority: 4 },
    { text: "ventilasjonsrens restaurant kjøkken",       group: "Segment og Bransje", intent: "local_market",         brandAgnostic: true,  commercial: 4, googleStyle: false, funnel: "consideration", priority: 4 },
    { text: "industriell ventilasjonsrens",              group: "Segment og Bransje", intent: "category",             brandAgnostic: true,  commercial: 4, googleStyle: false, funnel: "consideration", priority: 4 },
    // Teknisk Service
    { text: "service på ventilasjonsanlegg bolig",       group: "Teknisk Service",   intent: "feature_specific",      brandAgnostic: true,  commercial: 3, googleStyle: false, funnel: "consideration", priority: 3 },
    { text: "rens av balansert ventilasjon",             group: "Teknisk Service",   intent: "feature_specific",      brandAgnostic: true,  commercial: 3, googleStyle: false, funnel: "consideration", priority: 3 },
    { text: "vedlikehold ventilasjonsanlegg",            group: "Teknisk Service",   intent: "feature_specific",      brandAgnostic: true,  commercial: 3, googleStyle: false, funnel: "consideration", priority: 3 },
    { text: "filter bytte ventilasjon anlegg",           group: "Teknisk Service",   intent: "feature_specific",      brandAgnostic: true,  commercial: 3, googleStyle: true,  funnel: "consideration", priority: 3 },
    { text: "rens av ventilasjonsaggregat",              group: "Teknisk Service",   intent: "feature_specific",      brandAgnostic: true,  commercial: 3, googleStyle: false, funnel: "consideration", priority: 3 },
    // Merkenøytralt
    { text: "Ventilasjonsspesialisten erfaringer",       group: "Merkenøytralt",     intent: "brand_specific",        brandAgnostic: false, commercial: 2, googleStyle: false, funnel: "decision",      priority: 4 },
  ];

  const insertedPrompts: Array<typeof promptDefs[0] & { id: string }> = [];
  for (const p of promptDefs) {
    const [ins] = await db.insert(prompts).values({
      brandId: brandRow.id,
      promptGroupId: groupIds[p.group] ?? null,
      text: p.text,
      languageCode: "no",
      intentType: p.intent as any,
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: p.priority,
      brandAgnostic: p.brandAgnostic,
      funnelStage: p.funnel,
      googleSearchStyle: p.googleStyle,
      commercialIntent: p.commercial,
      sampleCount: 1,
      nextRunAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    }).returning().onConflictDoNothing();
    if (ins) (insertedPrompts as any).push({ ...p, id: ins.id });
  }

  const allPrompts = insertedPrompts.length > 0
    ? insertedPrompts
    : (await db.query.prompts.findMany({ where: eq(prompts.brandId, brandRow.id) })).map((r) => {
        const def = promptDefs.find((p) => p.text === r.text);
        return { ...(def ?? promptDefs[0]), id: r.id };
      });

  console.log(`   ${allPrompts.length} prompts across ${Object.keys(groupIds).length} groups`);

  // ── 11. Competitor candidates ─────────────────────────────────────────────────
  console.log("[8/16] Adding competitor candidates...");
  await db.insert(competitorCandidates).values([
    { brandId: brandRow.id, name: "Klimateknikk AS",   domain: "klimateknikk.no",  discoveredFrom: "ai_answer", firstPromptText: "beste ventilasjonsrens i Oslo",       appearanceCount: 12, status: "pending" },
    { brandId: brandRow.id, name: "Rens og Service AS", domain: "rensogservice.no", discoveredFrom: "ai_answer", firstPromptText: "ventilasjonsrens anbefaling",          appearanceCount: 8,  status: "pending" },
    { brandId: brandRow.id, name: "Luftrens Norge",    domain: "luftrens.no",       discoveredFrom: "ai_answer", firstPromptText: "industriell ventilasjonsrens",         appearanceCount: 6,  status: "pending" },
    { brandId: brandRow.id, name: "VentTech AS",       domain: "venttech.no",       discoveredFrom: "ai_answer", firstPromptText: "rens av balansert ventilasjon",        appearanceCount: 5,  status: "pending" },
  ]).onConflictDoNothing();

  // ── 12. Source entities ───────────────────────────────────────────────────────
  console.log("[9/16] Creating source entities...");
  const sourceEntityIds: Record<string, string> = {};
  for (const s of SOURCES) {
    const totalApps = Math.floor(30 + Math.random() * 80);
    const brandApps = Math.round(totalApps * s.brandP);
    const compApps  = Math.round(totalApps * s.compP);

    try {
      const [se] = await db.insert(sourceEntities).values({
        brandId: brandRow.id,
        organizationId: orgRow.id,
        domain: s.domain,
        title: s.domain,
        sourceType: s.type,
        isOwnDomain: s.isOwn,
        appearanceCount: totalApps,
        brandAppearanceCount: brandApps,
        competitorAppearanceCount: compApps,
        firstSeenAt: daysAgo(90),
        lastSeenAt: daysAgo(2),
      }).returning().onConflictDoNothing();
      if (se) sourceEntityIds[s.domain] = se.id;
    } catch { /* already exists */ }
  }

  const existingSEs = await db.query.sourceEntities.findMany({
    where: eq(sourceEntities.brandId, brandRow.id),
  });
  for (const se of existingSEs) sourceEntityIds[se.domain] = se.id;
  console.log(`   ${existingSEs.length} source entities`);

  // ── 13. Evaluation batches + runs + analyses ──────────────────────────────────
  console.log("[10/16] Creating evaluation batches, runs, and analyses...");

  const BATCH_CONFIGS = [
    { daysAgoStart: 87, daysAgoEnd: 85, brandMentionBase: 0.55, label: "Batch 1 (90 days ago)" },
    { daysAgoStart: 47, daysAgoEnd: 45, brandMentionBase: 0.59, label: "Batch 2 (45 days ago)"  },
    { daysAgoStart: 7,  daysAgoEnd: 5,  brandMentionBase: 0.62, label: "Batch 3 (5 days ago)"   },
  ];

  const batchRows: Array<{ id: string; config: typeof BATCH_CONFIGS[0] }> = [];
  let totalRuns = 0;

  for (const batchConfig of BATCH_CONFIGS) {
    console.log(`   Processing ${batchConfig.label}...`);
    const batchStarted   = daysAgo(batchConfig.daysAgoStart);
    const batchCompleted = daysAgo(batchConfig.daysAgoEnd);
    const totalPlanned   = allPrompts.length * MODELS.length; // 40 × 5 = 200

    const [batch] = await db.insert(evaluationBatches).values({
      brandId: brandRow.id,
      organizationId: orgRow.id,
      status: "completed",
      totalPlanned,
      completedCount: totalPlanned,
      failedCount: 0,
      samplesPerModel: 1,
      modelsJson: MODELS.map((m) => ({ key: m.providerKey, name: m.name, modelId: m.modelId })),
      startedAt: batchStarted,
      completedAt: batchCompleted,
      summary: `Ventilasjonsspesialisten har ${Math.round(batchConfig.brandMentionBase * 100)}% mention rate på tvers av ${MODELS.length} AI-modeller. ${
        batchConfig.brandMentionBase >= 0.61
          ? "Synligheten er stigende, særlig på sammenligning- og kjøpsintensjonssøk. Aktiv Rens forblir den dominerende konkurrenten."
          : "Synligheten bygger seg gradvis. Sterkest på lokale Oslo-søk. Rom for forbedring på prisrelaterte og tekniske søk."
      }`,
      overallMentionRate:       batchConfig.brandMentionBase,
      overallRecommendationRate: batchConfig.brandMentionBase * 0.65,
      overallAvgRank:           2.8 - batchConfig.brandMentionBase * 0.5,
      shareOfAiVoice:           batchConfig.brandMentionBase / 4.2,
      createdAt: batchStarted,
    }).returning();

    batchRows.push({ id: batch.id, config: batchConfig });

    // ── Prompt runs + analyses ───────────────────────────────────────────────
    for (const prompt of allPrompts) {
      for (const model of MODELS) {
        const providerId = providerMap[model.providerKey];
        if (!providerId) continue;

        const promptMentionRate = jitter(batchConfig.brandMentionBase + model.mentionBias, 0.20);
        const brandMentioned    = Math.random() < promptMentionRate;
        const brandRecommended  = brandMentioned && Math.random() < 0.65;
        const brandRank         = brandMentioned
          ? Math.max(1, Math.round(2.4 + model.rankBias + (Math.random() - 0.5) * 1.5))
          : null;

        // Pick competitors to mention (weighted by their mention probability)
        const mentionedCompetitors = COMPETITOR_PARAMS
          .filter((c) => Math.random() < c.base * 0.85)
          .slice(0, 5)
          .map((c) => c.name);

        const competitorRanks: Record<string, number> = {};
        let nextRank = 1;
        for (const cName of mentionedCompetitors) {
          if (brandMentioned && brandRank === nextRank) nextRank++;
          competitorRanks[cName] = nextRank++;
        }

        // Pick 2-5 sources
        const pickedSources = SOURCES
          .filter((s) => Math.random() < 0.28)
          .slice(0, 5);

        const sentiment = brandMentioned
          ? (Math.random() < 0.55 ? "positive" : Math.random() < 0.6 ? "neutral" : "mixed")
          : "neutral";

        const runStart = new Date(batchStarted.getTime() + (Math.random() * 3600 * 1000));
        const latency  = 1200 + Math.random() * 3800;
        const runEnd   = new Date(runStart.getTime() + latency);

        const rawAnswer = generateNorwegianAnswer(
          (prompt as any).text ?? "",
          brandMentioned,
          brandRank,
          mentionedCompetitors,
          model.providerKey,
        );

        const [run] = await withRetry(() => db.insert(promptRuns).values({
          promptId:          (prompt as any).id,
          providerId,
          model:             model.modelId,
          batchId:           batch.id,
          sampleIndex:       0,
          status:            "completed",
          runStartedAt:      runStart,
          runCompletedAt:    runEnd,
          latencyMs:         Math.round(latency),
          executionCountry:  "no",
          rawAnswer,
          normalizedAnswer:  rawAnswer,
          tokenUsageJson:    { prompt: 100 + Math.round(Math.random() * 60), completion: 250 + Math.round(Math.random() * 400), total: 350 + Math.round(Math.random() * 460) },
          costUsd:           0.0015 + Math.random() * 0.005,
          createdAt:         runStart,
        }).returning(), "promptRun");

        if (!run) continue;
        totalRuns++;

        // Answer analysis
        const [analysis] = await withRetry(() => db.insert(answerAnalyses).values({
          promptRunId:              run.id,
          brandMentioned,
          brandRank,
          brandRecommended,
          recommendationStrength:   brandRecommended ? 0.55 + Math.random() * 0.45 : null,
          sentiment:                sentiment as any,
          confidenceScore:          0.72 + Math.random() * 0.28,
          mentionedBrandsJson:      brandMentioned
            ? ["Ventilasjonsspesialisten", ...mentionedCompetitors]
            : mentionedCompetitors,
          competitorsMentionedJson: mentionedCompetitors,
          citationsJson:            pickedSources.slice(0, 3).map((s) => ({
            url:   pick(s.urls),
            title: `${s.domain} — Ventilasjonsrens`,
          })),
          sourceDomainsJson:        pickedSources.map((s) => s.domain),
          featureAssociationsJson:  brandMentioned
            ? ["profesjonell rens", "sertifiserte teknikere", "dokumentasjon", "nasjonal dekning"]
            : [],
          featuresBrandJson:        brandMentioned
            ? ["profesjonell rens", "sertifiserte teknikere", "rapport med bilder", "nasjonal dekning"]
            : [],
          featuresCompetitorsJson:  Object.fromEntries(
            mentionedCompetitors.map((c) => [c, ["erfarne teknikere", "rask levering", "konkurransedyktige priser"]])
          ),
          mentionStrength:          brandMentioned ? (brandRank === 1 ? "primary" : "secondary") : "none",
          answerType:               "list_with_descriptions",
          buyingAdvice:             brandRecommended,
          competitorRanksJson:      competitorRanks,
          parsedAt:                 runEnd,
        }).returning().onConflictDoNothing(), "answerAnalysis");

        // Source appearances
        for (const src of pickedSources) {
          const forBrand  = brandMentioned && Math.random() < src.brandP;
          const forComp   = !forBrand && mentionedCompetitors.length > 0 && Math.random() < src.compP;
          const compName  = forComp ? pick(mentionedCompetitors) : null;
          const compId    = compName ? (competitorMap[compName]?.id ?? null) : null;

          await db.insert(sourceAppearances).values({
            promptRunId:    run.id,
            brandId:        brandRow.id,
            domain:         src.domain,
            url:            pick(src.urls),
            title:          `${src.domain} — Ventilasjonsrens`,
            sourceType:     src.type,
            position:       pickedSources.indexOf(src) + 1,
            forBrand,
            competitorName: compName,
            createdAt:      runEnd,
          }).onConflictDoNothing();

          // Competitor mention record
          if (analysis && mentionedCompetitors.length > 0 && forComp && compName) {
            const competitor = competitorMap[compName];
            await db.insert(competitorMentions).values({
              analysisId:             analysis.id,
              promptRunId:            run.id,
              brandId:                brandRow.id,
              competitorId:           competitor?.id ?? null,
              competitorName:         compName,
              domain:                 competitor?.websiteUrl?.replace("https://www.", "").replace("/", "") ?? null,
              mentionCount:           1,
              rank:                   competitorRanks[compName] ?? null,
              recommended:            Math.random() < 0.5,
              recommendationStrength: 0.3 + Math.random() * 0.7,
              sentimentScore:         0.1 + Math.random() * 0.8,
              positionType:           "mention",
              createdAt:              runEnd,
            }).onConflictDoNothing();
          }
        }

        // ── Prompt model aggregate ────────────────────────────────────────────
        const pmMentionRate = jitter(batchConfig.brandMentionBase + model.mentionBias, 0.18);
        const pmRecRate     = pmMentionRate * jitter(0.65, 0.12);
        const pmAvgRank     = clamp(2.8 + model.rankBias + (Math.random() - 0.5) * 1.2, 1, 6);

        await withRetry(() => db.insert(promptModelAggregates).values({
          batchId:                    batch.id,
          promptId:                   (prompt as any).id,
          providerKey:                model.providerKey,
          modelId:                    model.modelId,
          samplesRun:                 1,
          mentionRate:                pmMentionRate,
          recommendationRate:         pmRecRate,
          avgRank:                    pmAvgRank,
          medianRank:                 pmAvgRank + (Math.random() - 0.5) * 0.4,
          bestRank:                   Math.max(1, Math.floor(pmAvgRank - 0.5)),
          worstRank:                  Math.ceil(pmAvgRank + 1.0),
          rankVariance:               0.2 + Math.random() * 0.9,
          sentimentDistJson:          { positive: Math.round(pmMentionRate * 3), neutral: 1, mixed: Math.round((1 - pmMentionRate) * 2) },
          competitorMentionCountsJson: Object.fromEntries(
            COMPETITOR_PARAMS.map((c) => [c.name, Math.random() < c.base ? 1 : 0])
          ),
          stabilityScore:             0.60 + Math.random() * 0.35,
          confidenceScore:            0.72 + Math.random() * 0.25,
        }).onConflictDoNothing(), "promptModelAggregate");

      } // model loop

      // ── Prompt snapshot (per batch) ──────────────────────────────────────────
      const psMentionRate = jitter(batchConfig.brandMentionBase, 0.15);
      const psAvgRank     = clamp(2.4 + (Math.random() - 0.5) * 1.5, 1, 6);
      await db.insert(promptSnapshots).values({
        brandId:          brandRow.id,
        promptId:         (prompt as any).id,
        batchId:          batch.id,
        date:             batchStarted,
        mentionRate:      psMentionRate,
        recommendationRate: psMentionRate * 0.65,
        avgRank:          psAvgRank,
        bestRank:         Math.max(1, Math.floor(psAvgRank - 0.5)),
        worstRank:        Math.ceil(psAvgRank + 1.5),
        stabilityScore:   0.60 + Math.random() * 0.35,
        samplesRun:       MODELS.length,
        sov:              BRAND_BASE.sov * jitter(1, 0.2),
        topCompetitor:    COMPETITOR_PARAMS[0].name,
        sentimentScore:   0.2 + Math.random() * 0.5,
        createdAt:        batchStarted,
      }).onConflictDoNothing();

    } // prompt loop
  } // batch loop

  console.log(`   ${totalRuns} prompt runs created`);

  // ── 14. Model snapshots (latest date) ────────────────────────────────────────
  console.log("[11/16] Creating model snapshots...");
  for (const model of MODELS) {
    const mMentionRate = jitter(BRAND_BASE.mentionRate + model.mentionBias, 0.12);
    await db.insert(modelSnapshots).values({
      brandId:           brandRow.id,
      providerKey:       model.providerKey,
      modelId:           model.modelId,
      date:              daysAgo(5),
      mentionRate:       mMentionRate,
      recommendationRate: mMentionRate * 0.65,
      avgRank:           clamp(BRAND_BASE.avgRank + model.rankBias + (Math.random() - 0.5) * 0.6, 1, 6),
      stabilityScore:    0.60 + Math.random() * 0.35,
      samplesRun:        allPrompts.length,
      sov:               BRAND_BASE.sov * jitter(1, 0.15),
      sentimentScore:    0.2 + Math.random() * 0.45,
      createdAt:         daysAgo(5),
    }).onConflictDoNothing();
  }

  // ── 15. Location snapshots (latest date) ─────────────────────────────────────
  console.log("[12/16] Creating location snapshots...");
  for (const loc of locationDefs) {
    const lMentionRate = jitter(BRAND_BASE.mentionRate * loc.mentionMult, 0.08);
    await db.insert(locationSnapshots).values({
      brandId:           brandRow.id,
      countryCode:       loc.countryCode,
      date:              daysAgo(5),
      mentionRate:       lMentionRate,
      recommendationRate: lMentionRate * 0.65,
      avgRank:           clamp(BRAND_BASE.avgRank + (Math.random() - 0.5) * 0.8, 1, 6),
      sov:               BRAND_BASE.sov * loc.mentionMult * jitter(1, 0.1),
      aioPresenceRate:   0.30 + Math.random() * 0.35,
      aioMentionRate:    0.18 + Math.random() * 0.25,
      samplesRun:        allPrompts.length * MODELS.length,
      createdAt:         daysAgo(5),
    }).onConflictDoNothing();
  }

  // ── 16. 90 days of visibility snapshots ──────────────────────────────────────
  console.log("[13/16] Creating 90 days of visibility snapshots...");
  const existingSnaps = await db.query.visibilitySnapshots.findMany({
    where: eq(visibilitySnapshots.brandId, brandRow.id),
  });

  if (existingSnaps.length < 80) {
    const snapValues = [];
    for (let d = 90; d >= 0; d--) {
      const t = 1 - d / 90; // 0.0 at day 90, 1.0 today
      const mentionRate      = clamp(0.55 + t * 0.07 + (Math.random() - 0.5) * 0.04, 0.45, 0.72);
      const recRate          = mentionRate * clamp(0.65 + (Math.random() - 0.5) * 0.08, 0.55, 0.78);
      const sov              = clamp(0.13 + t * 0.03 + (Math.random() - 0.5) * 0.02, 0.09, 0.22);
      const avgRank          = clamp(3.0 - t * 0.6 + (Math.random() - 0.5) * 0.4, 1.8, 4.5);
      const aiVisibilityScore = clamp(mentionRate * 38 + recRate * 32 + (1 / Math.max(avgRank, 1)) * 30, 0, 100);

      snapValues.push({
        brandId:           brandRow.id,
        date:              daysAgo(d),
        mentionRate,
        recommendationRate: recRate,
        shareOfVoice:      sov,
        averageRank:       avgRank,
        aiVisibilityScore,
        sentimentScore:    0.15 + t * 0.18 + (Math.random() - 0.5) * 0.05,
        promptsRun:        allPrompts.length * MODELS.length,
      });
    }
    // Insert in batches of 50
    for (let i = 0; i < snapValues.length; i += 50) {
      await db.insert(visibilitySnapshots).values(snapValues.slice(i, i + 50)).onConflictDoNothing();
    }
  }
  console.log(`   90 days of visibility snapshots done`);

  // ── 17. 90 days of competitor snapshots ──────────────────────────────────────
  console.log("[14/16] Creating 90 days of competitor snapshots...");
  const sqlClient = postgres(process.env.DATABASE_URL!, { ssl: "require" });

  for (const compRow of competitorRows) {
    const params = COMPETITOR_PARAMS.find((c) => c.name === compRow.name) ?? COMPETITOR_PARAMS[0];

    for (let d = 90; d >= 0; d--) {
      const t = 1 - d / 90;
      const mentionRate = clamp(params.base + params.trend * (90 - d) + (Math.random() - 0.5) * 0.06, 0.15, 0.92);
      const sov         = clamp(params.sov + (Math.random() - 0.5) * 0.025, 0.03, 0.35);
      const avgRank     = clamp(params.avgRank + (Math.random() - 0.5) * 0.6, 1.0, 6.0);
      const recRate     = clamp(params.recRate + params.trend * (90 - d) * 2 + (Math.random() - 0.5) * 0.06, 0.05, 0.85);
      const total       = allPrompts.length * MODELS.length;
      const mentioned   = Math.round(total * mentionRate);

      await sqlClient`
        INSERT INTO competitor_snapshots (brand_id, competitor_id, date, mention_rate, share_of_voice, avg_rank, recommendation_rate, prompts_mentioned, prompts_total)
        VALUES (${brandRow.id}, ${compRow.id}, ${daysAgo(d)}, ${mentionRate}, ${sov}, ${avgRank}, ${recRate}, ${mentioned}, ${total})
        ON CONFLICT DO NOTHING
      `;
    }
  }
  await sqlClient.end();
  console.log(`   ${competitorRows.length * 91} competitor snapshot rows inserted`);

  // ── 18. Gap records ───────────────────────────────────────────────────────────
  console.log("[15/16] Creating gap records...");
  const sqlClient2 = postgres(process.env.DATABASE_URL!, { ssl: "require" });

  const gapData = [
    // UGC gaps
    { gapType: "ugc_gap",     domain: "diskusjon.no",         url: "https://www.diskusjon.no/topic/ventilasjonsrens/", sourceType: "ugc_community",   opportunityScore: 91, competitorCount: 52, brandCount: 2,  competitors: ["Aktiv Rens AS", "Oslo Ventilasjonsrens", "CityMaid Ventilasjon"],               priority: "critical", prompts: ["hvem renser ventilasjon i Norge", "beste firma for ventilasjonsrens"] },
    { gapType: "ugc_gap",     domain: "boligeier.no",         url: "https://www.boligeier.no/forum/ventilasjon/",       sourceType: "ugc_community",   opportunityScore: 85, competitorCount: 44, brandCount: 4,  competitors: ["Aktiv Rens AS", "Norsk Ventilasjonsrens", "Oslo Ventilasjonsrens"],           priority: "high",     prompts: ["ventilasjonsrens borettslag", "ventilasjonsrens sameie pris"] },
    { gapType: "ugc_gap",     domain: "reddit.com",           url: "https://www.reddit.com/r/norge/",                   sourceType: "ugc_community",   opportunityScore: 78, competitorCount: 38, brandCount: 3,  competitors: ["Aktiv Rens AS", "CityMaid Ventilasjon", "Recover AS"],                        priority: "high",     prompts: ["dårlig luft inne hva kan jeg gjøre", "beste ventilasjonsrens i Oslo"] },
    { gapType: "ugc_gap",     domain: "byggebolig.no",        url: "https://www.byggebolig.no/forum/ventilasjon/",      sourceType: "ugc_community",   opportunityScore: 65, competitorCount: 28, brandCount: 5,  competitors: ["Aktiv Rens AS", "Oslo Ventilasjonsrens"],                                     priority: "high",     prompts: ["rens av balansert ventilasjon", "vedlikehold ventilasjonsanlegg"] },
    // Source gaps (directories)
    { gapType: "source_gap",  domain: "finn.no",              url: "https://www.finn.no/tjenester/hjem-og-hage/ventilasjonsrens", sourceType: "directory", opportunityScore: 88, competitorCount: 63, brandCount: 12, competitors: ["Aktiv Rens AS", "CityMaid Ventilasjon", "Oslo Ventilasjonsrens", "Norsk Ventilasjonsrens"], priority: "critical", prompts: ["beste ventilasjonsrens i Oslo", "ventilasjonsrens anbefaling", "ventilasjonsrens Oslo"] },
    { gapType: "source_gap",  domain: "mittanbud.no",         url: "https://www.mittanbud.no/tjenester/ventilasjonsrens", sourceType: "directory",      opportunityScore: 82, competitorCount: 55, brandCount: 18, competitors: ["Aktiv Rens AS", "Oslo Ventilasjonsrens", "Norsk Ventilasjonsrens"],           priority: "critical", prompts: ["ventilasjonsrens anbefaling", "tilbud på ventilasjonsrens"] },
    { gapType: "source_gap",  domain: "trustpilot.com",       url: "https://www.trustpilot.com/categories/hvac_cleaning", sourceType: "review_site",    opportunityScore: 75, competitorCount: 48, brandCount: 22, competitors: ["Aktiv Rens AS", "CityMaid Ventilasjon", "Recover AS"],                        priority: "high",     prompts: ["ventilasjonsrens anbefaling", "beste firma for ventilasjonsrens", "sammenlign ventilasjonsrens firmaer"] },
    { gapType: "source_gap",  domain: "gulesider.no",         url: "https://www.gulesider.no/finn/ventilasjonsrens",    sourceType: "directory",        opportunityScore: 68, competitorCount: 40, brandCount: 15, competitors: ["Aktiv Rens AS", "Oslo Ventilasjonsrens"],                                     priority: "high",     prompts: ["ventilasjonsrens firma nær meg", "ventilasjonsrens pris"] },
    // AIO gaps
    { gapType: "aio_gap",     domain: "google_ai_overview",   url: null, sourceType: "ai_overview",                                                       opportunityScore: 80, competitorCount: 35, brandCount: 8,  competitors: ["Aktiv Rens AS", "Oslo Ventilasjonsrens", "Recover AS"],                        priority: "high",     prompts: ["beste ventilasjonsrens i Oslo", "hva koster rens av ventilasjon", "ventilasjonsrens pris"] },
    { gapType: "aio_gap",     domain: "google_ai_overview_local", url: null, sourceType: "ai_overview",                                                    opportunityScore: 72, competitorCount: 28, brandCount: 5,  competitors: ["Aktiv Rens AS", "CityMaid Ventilasjon"],                                      priority: "high",     prompts: ["ventilasjonsrens Bergen", "ventilasjonsrens Trondheim", "ventilasjonsrens Stavanger"] },
    // URL-level gaps
    { gapType: "url_gap",     domain: "naaf.no",              url: "https://www.naaf.no/rad-og-informasjon/inneklima/", sourceType: "corporate",         opportunityScore: 60, competitorCount: 22, brandCount: 3,  competitors: ["Aktiv Rens AS", "Norsk Ventilasjonsrens"],                                     priority: "medium",   prompts: ["dårlig inneklima symptomer årsaker", "tegn på at ventilasjonen trenger rens"] },
    { gapType: "url_gap",     domain: "ventilasjonsforum.no", url: "https://www.ventilasjonsforum.no/forum/",           sourceType: "ugc_community",     opportunityScore: 58, competitorCount: 18, brandCount: 4,  competitors: ["Norsk Ventilasjonsrens", "Luft og Miljø AS"],                                  priority: "medium",   prompts: ["rens av balansert ventilasjon", "filter bytte ventilasjon anlegg"] },
    { gapType: "url_gap",     domain: "aftenposten.no",       url: "https://www.aftenposten.no/forbruker/i/inneklima/", sourceType: "news_media",        opportunityScore: 55, competitorCount: 16, brandCount: 2,  competitors: ["Polygon AS", "Recover AS"],                                                    priority: "medium",   prompts: ["dårlig luft inne hva kan jeg gjøre", "mugg i ventilasjon løsning"] },
    // Owned domain gap (underperforming)
    { gapType: "owned_domain_gap", domain: "ventilasjonsspesialisten.no", url: "https://www.ventilasjonsspesialisten.no/priser/", sourceType: "own_domain", opportunityScore: 45, competitorCount: 0, brandCount: 22, competitors: [], priority: "medium", prompts: ["hva koster rens av ventilasjon", "ventilasjonsrens pris"] },
    // Additional high-priority gaps
    { gapType: "source_gap",  domain: "huseierne.no",         url: "https://www.huseierne.no/rad-og-veiledning/ventilasjon/", sourceType: "ugc_community", opportunityScore: 62, competitorCount: 25, brandCount: 6, competitors: ["Norsk Ventilasjonsrens", "Oslo Ventilasjonsrens"],                            priority: "medium",   prompts: ["ventilasjonsrens borettslag", "service på ventilasjonsanlegg bolig"] },
  ];

  for (const gap of gapData) {
    await sqlClient2`
      INSERT INTO gap_records (brand_id, organization_id, gap_type, domain, url, source_type, opportunity_score, competitor_count, brand_count, affected_prompts_json, competitors_json, priority, status)
      VALUES (
        ${brandRow.id}, ${orgRow.id}, ${gap.gapType}, ${gap.domain},
        ${gap.url ?? null}, ${gap.sourceType},
        ${gap.opportunityScore}, ${gap.competitorCount}, ${gap.brandCount},
        ${JSON.stringify(gap.prompts)}, ${JSON.stringify(gap.competitors)},
        ${gap.priority}, 'open'
      )
      ON CONFLICT (brand_id, domain) DO UPDATE SET
        opportunity_score = EXCLUDED.opportunity_score,
        competitor_count  = EXCLUDED.competitor_count,
        brand_count       = EXCLUDED.brand_count,
        updated_at        = NOW()
    `;
  }
  await sqlClient2.end();

  // ── 19. Google AI Scans ───────────────────────────────────────────────────────
  console.log("[16/16] Creating Google AI scans, trend events, and visibility events...");

  const aioScanDefs = [
    { query: "beste ventilasjonsrens i Oslo",           hasAioP: 0.80, brandInAioP: 0.40, promptText: "beste ventilasjonsrens i Oslo" },
    { query: "ventilasjonsrens pris",                   hasAioP: 0.70, brandInAioP: 0.18, promptText: "ventilasjonsrens pris" },
    { query: "hvem renser ventilasjon i Norge",         hasAioP: 0.55, brandInAioP: 0.28, promptText: "hvem renser ventilasjon i Norge" },
    { query: "ventilasjonsrens Oslo",                   hasAioP: 0.75, brandInAioP: 0.35, promptText: "ventilasjonsrens Oslo" },
    { query: "beste firma for ventilasjonsrens",        hasAioP: 0.65, brandInAioP: 0.25, promptText: "beste firma for ventilasjonsrens" },
    { query: "ventilasjonsrens anbefaling",             hasAioP: 0.60, brandInAioP: 0.30, promptText: "ventilasjonsrens anbefaling" },
    { query: "hva koster rens av ventilasjon",          hasAioP: 0.72, brandInAioP: 0.20, promptText: "hva koster rens av ventilasjon" },
    { query: "tilbud på ventilasjonsrens",              hasAioP: 0.55, brandInAioP: 0.22, promptText: "tilbud på ventilasjonsrens" },
    { query: "ventilasjonsrens borettslag",             hasAioP: 0.50, brandInAioP: 0.32, promptText: "ventilasjonsrens borettslag" },
    { query: "dårlig luft inne hva kan jeg gjøre",      hasAioP: 0.40, brandInAioP: 0.12, promptText: "dårlig luft inne hva kan jeg gjøre" },
    { query: "mugg i ventilasjon løsning",              hasAioP: 0.35, brandInAioP: 0.10, promptText: "mugg i ventilasjon løsning" },
    { query: "bestille ventilasjonsrens online",        hasAioP: 0.45, brandInAioP: 0.38, promptText: "bestille ventilasjonsrens online" },
    { query: "ventilasjonsrens Bergen",                 hasAioP: 0.60, brandInAioP: 0.28, promptText: "ventilasjonsrens Bergen" },
    { query: "ventilasjonsrens Trondheim",              hasAioP: 0.55, brandInAioP: 0.22, promptText: "ventilasjonsrens Trondheim" },
    { query: "ventilasjonsrens Stavanger",              hasAioP: 0.55, brandInAioP: 0.24, promptText: "ventilasjonsrens Stavanger" },
    { query: "industriell ventilasjonsrens",            hasAioP: 0.42, brandInAioP: 0.20, promptText: "industriell ventilasjonsrens" },
    { query: "ventilasjonsrens restaurant kjøkken",     hasAioP: 0.48, brandInAioP: 0.26, promptText: "ventilasjonsrens restaurant kjøkken" },
    { query: "rens av balansert ventilasjon",           hasAioP: 0.38, brandInAioP: 0.18, promptText: "rens av balansert ventilasjon" },
    { query: "filter bytte ventilasjon anlegg",         hasAioP: 0.45, brandInAioP: 0.22, promptText: "filter bytte ventilasjon anlegg" },
    { query: "Ventilasjonsspesialisten erfaringer",     hasAioP: 0.30, brandInAioP: 0.55, promptText: "Ventilasjonsspesialisten erfaringer" },
  ];

  // Create 3 scans per query (over 3 time periods)
  for (const scanDef of aioScanDefs) {
    const promptRow = allPrompts.find((p) => (p as any).text === scanDef.promptText);
    for (const scanAge of [75, 40, 6]) {
      const hasAio       = Math.random() < scanDef.hasAioP;
      const brandInAio   = hasAio && Math.random() < scanDef.brandInAioP;
      const brandOrganic = Math.random() < 0.45 ? Math.ceil(Math.random() * 8) : null;

      await db.insert(googleAiScans).values({
        brandId:      brandRow.id,
        organizationId: orgRow.id,
        promptId:     promptRow ? (promptRow as any).id : null,
        query:        scanDef.query,
        countryCode:  "no",
        languageCode: "no",
        hasAiOverview: hasAio,
        aiOverviewText: hasAio
          ? `AI-oversikt for "${scanDef.query}": Flere norske selskaper tilbyr profesjonell ventilasjonsrens. ${brandInAio ? "Ventilasjonsspesialisten er en av de ledende aktørene med sertifiserte teknikere og nasjonal dekning." : "Aktiv Rens AS og Oslo Ventilasjonsrens er blant de mest anbefalte aktørene."}`
          : null,
        aiOverviewCitedDomains: hasAio
          ? [
              { url: "https://www.mittanbud.no/tjenester/ventilasjonsrens", domain: "mittanbud.no", title: "Ventilasjonsrens — Mittanbud.no" },
              { url: "https://www.finn.no/tjenester/hjem-og-hage/ventilasjonsrens", domain: "finn.no", title: "Ventilasjonsrens — FINN.no" },
              ...(brandInAio ? [{ url: "https://www.ventilasjonsspesialisten.no/", domain: "ventilasjonsspesialisten.no", title: "Ventilasjonsspesialisten — Profesjonell ventilasjonsrens" }] : []),
            ]
          : [],
        brandInAiOverview:    brandInAio,
        brandOrganicPosition: brandOrganic,
        organicResults: [
          { position: 1, url: "https://www.aktivrens.no/ventilasjonsrens/", domain: "aktivrens.no", title: "Aktiv Rens AS — Ventilasjonsrens", snippet: "Profesjonell ventilasjonsrens med sertifiserte teknikere." },
          { position: 2, url: "https://www.mittanbud.no/tjenester/ventilasjonsrens", domain: "mittanbud.no", title: "Ventilasjonsrens priser — Mittanbud.no", snippet: "Innhent gratis tilbud fra lokale fagfolk." },
          { position: 3, url: "https://www.finn.no/tjenester/hjem-og-hage/ventilasjonsrens", domain: "finn.no", title: "Ventilasjonsrens — FINN.no", snippet: "Finn lokale ventilasjonsrens-firma nær deg." },
          ...(brandOrganic ? [{ position: brandOrganic, url: "https://www.ventilasjonsspesialisten.no/", domain: "ventilasjonsspesialisten.no", title: "Ventilasjonsspesialisten", snippet: "Ledende spesialist på ventilasjonsrens i Norge." }] : []),
        ],
        competitorAppearances: [
          { domain: "aktivrens.no",         position: 1 },
          { domain: "osloventilasjonsrens.no", position: 4 },
        ],
        scannedAt: daysAgo(scanAge),
        createdAt: daysAgo(scanAge),
      }).onConflictDoNothing();
    }
  }

  // ── 20. Trend events ──────────────────────────────────────────────────────────

  const lastBatch = batchRows[batchRows.length - 1];
  const prevBatch = batchRows[batchRows.length - 2];
  const firstBatch = batchRows[0];

  const trendEventDefs = [
    // Competitor overtakes
    { type: "competitor_overtook", severity: "warning", title: "Aktiv Rens overtok førsteplassen på lokale Oslo-søk", description: "Aktiv Rens AS har økt sin mention rate fra 68% til 74% på lokale Oslo-søk over de siste 30 dagene. Gapet mot Ventilasjonsspesialisten har økt med 6pp.", entityType: "competitor", entityName: "Aktiv Rens AS", metricName: "mention_rate", prevValue: 0.68, currValue: 0.74, delta: 0.06, competitorName: "Aktiv Rens AS", daysAgoN: 12 },
    { type: "competitor_overtook", severity: "warning", title: "Recover AS klatrer på problem-baserte søk", description: "Recover AS har økt fra 4. til 3. plass på problembaserte søk (mugg, dårlig luft) og nærmer seg Ventilasjonsspesialisten på disse søkefrasene.", entityType: "competitor", entityName: "Recover AS", metricName: "avg_rank", prevValue: 4.1, currValue: 3.2, delta: -0.9, competitorName: "Recover AS", daysAgoN: 8 },
    // Visibility increases
    { type: "mention_rate_increase", severity: "info", title: "Ventilasjonsrens pris — synlighet økt med 9pp", description: "Ventilasjonsspesialisten sin mention rate på prisrelaterte søk har økt fra 45% til 54% etter siste batch. Dette er en positiv trend.", entityType: "prompt_group", entityName: "Pris og Verdi", metricName: "mention_rate", prevValue: 0.45, currValue: 0.54, delta: 0.09, competitorName: null, daysAgoN: 5 },
    { type: "mention_rate_increase", severity: "info", title: "Merkesøk gir høy synlighet", description: "Søket 'Ventilasjonsspesialisten erfaringer' gir 82% mention rate på tvers av alle modeller. Merkekjennsheten er sterk.", entityType: "prompt", entityName: "Ventilasjonsspesialisten erfaringer", metricName: "mention_rate", prevValue: 0.74, currValue: 0.82, delta: 0.08, competitorName: null, daysAgoN: 5 },
    // Visibility drops
    { type: "mention_rate_decrease", severity: "warning", title: "Nedgang på tekniske søk", description: "Mention rate på tekniske søk (balansert ventilasjon, aggregat-rens) falt fra 58% til 49% mellom batch 2 og 3. Norsk Ventilasjonsrens og Luft og Miljø AS tar markedsandeler her.", entityType: "prompt_group", entityName: "Teknisk Service", metricName: "mention_rate", prevValue: 0.58, currValue: 0.49, delta: -0.09, competitorName: null, daysAgoN: 5 },
    { type: "sov_decrease", severity: "warning", title: "Share of AI Voice falt 2pp siden forrige batch", description: "Ventilasjonsspesialisten sin SoAV gikk fra 17% til 15% mellom batch 2 og 3, primært på grunn av økt konkurrentsynlighet på sammenligningssøk.", entityType: "brand", entityName: "Ventilasjonsspesialisten", metricName: "share_of_voice", prevValue: 0.17, currValue: 0.15, delta: -0.02, competitorName: null, daysAgoN: 5 },
    // New sources
    { type: "source_new", severity: "info", title: "Ny kilde oppdaget: ventilasjonsforum.no", description: "ventilasjonsforum.no har begynt å dukke opp i AI-svar for tekniske ventilasjons-søk. Konkurrentenes innlegg dominerer forumet (18 vs 4 for Ventilasjonsspesialisten).", entityType: "source", entityName: "ventilasjonsforum.no", metricName: "appearance_count", prevValue: 0, currValue: 8, delta: 8, competitorName: null, daysAgoN: 18 },
    { type: "source_growth", severity: "info", title: "diskusjon.no vokser som kilde i AI-svar", description: "diskusjon.no fremkommer nå i 28% av AI-svar for kategori-søk, opp fra 15% for 45 dager siden. Konkurrenter har 52 nevnelser vs. 2 for Ventilasjonsspesialisten.", entityType: "source", entityName: "diskusjon.no", metricName: "appearance_count", prevValue: 22, currValue: 52, delta: 30, competitorName: null, daysAgoN: 10 },
    // AIO events
    { type: "aio_new", severity: "info", title: "Google AI Overview aktivert for 3 nye søkefraser", description: "Google har aktivert AI Overview for 'ventilasjonsrens Bergen', 'ventilasjonsrens Trondheim' og 'tilbud på ventilasjonsrens'. Ventilasjonsspesialisten er ikke synlig i noen av disse ennå.", entityType: "feature", entityName: "Google AI Overview", metricName: "aio_presence_rate", prevValue: 0.38, currValue: 0.53, delta: 0.15, competitorName: null, daysAgoN: 20 },
    { type: "aio_mention_increase", severity: "info", title: "Brand dukker opp i Google AIO for Oslo-søk", description: "Ventilasjonsspesialisten er nå synlig i Google AI Overview for 'beste ventilasjonsrens i Oslo' i 42% av scanningene, opp fra 28% for 6 uker siden.", entityType: "feature", entityName: "Google AI Overview", metricName: "brand_in_aio_rate", prevValue: 0.28, currValue: 0.42, delta: 0.14, competitorName: null, daysAgoN: 7 },
    // Model disagreement
    { type: "model_disagreement", severity: "warning", title: "GPT-4o og Llama er sterkt uenige om 'beste firma for ventilasjonsrens'", description: "GPT-4o nevner Ventilasjonsspesialisten i 78% av kjøringene; Meta Llama kun i 38%. Høy modell-volatilitet er et tegn på at innholdet ikke er konsistent nok.", entityType: "prompt", entityName: "beste firma for ventilasjonsrens", metricName: "model_agreement_score", prevValue: 0.65, currValue: 0.48, delta: -0.17, competitorName: null, daysAgoN: 5 },
    // Rank improvements
    { type: "rank_improvement", severity: "info", title: "Gjennomsnittlig plassering forbedret med 0.4 posisjoner", description: "Ventilasjonsspesialisten sin gjennomsnittlige rangering gikk fra 2.8 til 2.4 mellom batch 1 og batch 3. Sterkest forbedring på kjøpsintensjons-søk.", entityType: "brand", entityName: "Ventilasjonsspesialisten", metricName: "avg_rank", prevValue: 2.8, currValue: 2.4, delta: -0.4, competitorName: null, daysAgoN: 5 },
  ];

  for (const ev of trendEventDefs) {
    const compRow = ev.competitorName ? competitorMap[ev.competitorName] : null;
    await db.insert(trendEvents).values({
      brandId:       brandRow.id,
      organizationId: orgRow.id,
      eventType:     ev.type,
      severity:      ev.severity,
      title:         ev.title,
      description:   ev.description,
      entityType:    ev.entityType,
      entityName:    ev.entityName,
      metricName:    ev.metricName,
      prevValue:     ev.prevValue,
      currValue:     ev.currValue,
      delta:         ev.delta,
      competitorId:  compRow?.id ?? null,
      batchId:       lastBatch?.id ?? null,
      date:          daysAgo(ev.daysAgoN),
      createdAt:     daysAgo(ev.daysAgoN),
    }).onConflictDoNothing();
  }

  // ── 21. Visibility events ─────────────────────────────────────────────────────

  const visEventDefs = [
    { type: "mention_rate_increase",  severity: "info",    title: "Mention rate økt fra 55% til 62% over 90 dager",        description: "Ventilasjonsspesialisten sin mention rate har vokst jevnt fra 55% til 62% gjennom 90-dagersperioden, primært drevet av lokale søk i Oslo og borettslag-segmentet.", batchId: lastBatch?.id, daysAgoN: 5 },
    { type: "competitor_overtook",    severity: "warning", title: "Aktiv Rens AS befester lederplass",                      description: "Aktiv Rens AS har 72% mention rate og 19% SoAV — klart foran Ventilasjonsspesialisten (62%/16%). Gapet har økt 2pp siden batch 1.", batchId: lastBatch?.id, competitorId: competitorMap["Aktiv Rens AS"]?.id, daysAgoN: 5 },
    { type: "source_new",             severity: "info",    title: "Ny kilde: ventilasjonsforum.no begynner å siteres",       description: "ventilasjonsforum.no er en voksende kilde i AI-svar for tekniske spørsmål. Bransjeinnhold her kan bidra til økt sitering.", batchId: lastBatch?.id, sourceDomain: "ventilasjonsforum.no", daysAgoN: 18 },
    { type: "prompt_volatility",      severity: "warning", title: "'sammenlign ventilasjonsrens firmaer' er volatilt",       description: "Høy variasjon mellom modellene. GPT-4o nevner Ventilasjonsspesialisten 74%; Gemini bare 42%. Mer strukturert innhold kan redusere denne forskjellen.", batchId: lastBatch?.id, promptId: allPrompts.find((p) => (p as any).text?.includes("sammenlign"))?.id, daysAgoN: 5 },
    { type: "mention_rate_decrease",  severity: "warning", title: "Tekniske søk: mention rate faller",                      description: "Søk om 'rens av balansert ventilasjon' og 'ventilasjonsaggregat' viser fallende mention rate (-9pp). Norsk Ventilasjonsrens og Luft og Miljø AS tar disse posisjonene.", batchId: lastBatch?.id, daysAgoN: 5 },
    { type: "aio_mention_increase",   severity: "info",    title: "Google AIO synlighet i Oslo forbedret",                  description: "Brand visibility i Google AI Overview for Oslo-søk økt fra 28% til 42%, noe som antyder at strukturert innhold på nettsiden begynner å gi resultater.", batchId: lastBatch?.id, daysAgoN: 7 },
  ];

  for (const ev of visEventDefs) {
    await db.insert(visibilityEvents).values({
      brandId:       brandRow.id,
      organizationId: orgRow.id,
      eventType:     ev.type,
      severity:      ev.severity,
      title:         ev.title,
      description:   ev.description,
      competitorId:  (ev as any).competitorId ?? null,
      promptId:      (ev as any).promptId ?? null,
      sourceDomain:  (ev as any).sourceDomain ?? null,
      batchId:       ev.batchId ?? null,
      createdAt:     daysAgo(ev.daysAgoN),
    }).onConflictDoNothing();
  }

  // ── Done ──────────────────────────────────────────────────────────────────────

  console.log("\n=== Seed complete ===\n");
  console.log(`Organization:   ${orgRow.name} (slug: ${orgRow.slug})`);
  console.log(`Brand:          ${brandRow.name} (${brandRow.id})`);
  console.log(`User:           ${userRow.email}`);
  console.log(`Prompts:        ${allPrompts.length} across 8 groups`);
  console.log(`Competitors:    ${competitorRows.length}`);
  console.log(`Batches:        ${batchRows.length} (600 runs total)`);
  console.log(`Snapshots:      90 days visibility + 90 days × 8 competitors`);
  console.log(`Gap records:    ${gapData.length}`);
  console.log(`Trend events:   ${trendEventDefs.length}`);
  console.log(`AIO scans:      ${aioScanDefs.length * 3}`);
  console.log(`\nNavigate to: /app/ventilasjon/brands/${brandRow.id}/`);
}

seed()
  .catch((err) => { console.error("Seed failed:", err); process.exit(1); })
  .finally(() => client.end());
