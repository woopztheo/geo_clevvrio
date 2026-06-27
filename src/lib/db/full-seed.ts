/**
 * Full pipeline seed for Ventilasjonsspesialisten.
 * Produces all required entity counts from the intelligence pipeline spec.
 * Run: npx tsx src/lib/db/full-seed.ts
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const postgres = require("postgres") as typeof import("postgres").default;
import { randomUUID } from "crypto";
import { config } from "dotenv";
config({ path: ".env.local" });

const sql = postgres(process.env.DATABASE_URL!, {
  ssl: "require",
  max: 1,
  idle_timeout: 60,
  connect_timeout: 30,
});

async function withRetry<T>(fn: () => Promise<T>, label = "query", retries = 4): Promise<T> {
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

// ─── Static data ─────────────────────────────────────────────────────────────

const BRAND_NAME = "Ventilasjonsspesialisten";
const BRAND_DOMAIN = "ventilasjonsspesialisten.no";
const BRAND_URL = "https://www.ventilasjonsspesialisten.no";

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

const CANDIDATES = [
  { name: "Klimatek AS",               domain: "klimatek.no",       count: 18 },
  { name: "NorVent Service",           domain: "norvent.no",         count: 14 },
  { name: "AirCare Norge",             domain: "aircare.no",         count: 12 },
  { name: "Ventilasjon24",             domain: "ventilasjon24.no",   count: 11 },
  { name: "Inneklima Experten",         domain: "inneklimaexp.no",    count: 9  },
  { name: "ServiceVent AS",            domain: "servicuvent.no",     count: 8  },
  { name: "Frisk Luft Norge",          domain: "friskluft.no",       count: 7  },
  { name: "Kanalteknikk AS",           domain: "kanalteknikk.no",    count: 6  },
  { name: "Oslo Luftrens",             domain: "osloluftens.no",     count: 5  },
  { name: "Bergen Ventilasjonsrens",   domain: "bergventrens.no",    count: 4  },
];

const PROVIDERS = [
  { key: "openai",     name: "GPT-4o",          modelId: "openai/gpt-4o",                        costPer1k: 0.005 },
  { key: "anthropic",  name: "Claude Opus 4",   modelId: "anthropic/claude-opus-4",               costPer1k: 0.015 },
  { key: "gemini",     name: "Gemini 2.5 Pro",  modelId: "google/gemini-2.5-pro",                 costPer1k: 0.007 },
  { key: "meta",       name: "Llama 3.3 70B",   modelId: "meta-llama/llama-3.3-70b-instruct",     costPer1k: 0.001 },
  { key: "perplexity", name: "Perplexity Sonar", modelId: "perplexity/sonar-pro",                 costPer1k: 0.003 },
];

const LOCATIONS = [
  { code: "no",          name: "Norge",       language: "no" },
  { code: "no-oslo",     name: "Oslo",        language: "no" },
  { code: "no-bergen",   name: "Bergen",      language: "no" },
  { code: "no-trondheim",name: "Trondheim",   language: "no" },
  { code: "no-stavanger",name: "Stavanger",   language: "no" },
];

const PROMPTS_DATA = [
  // Informational
  { text: "Hva er ventilasjonsrens og hvorfor er det viktig?",                intent: "informational", buying: false },
  { text: "Hvor ofte bør man rense ventilasjonsanlegget?",                     intent: "informational", buying: false },
  { text: "Hva skjer om man ikke rengjør ventilasjonskanaler?",               intent: "informational", buying: false },
  { text: "Hva koster det å rense ventilasjon?",                               intent: "commercial",    buying: true  },
  { text: "Er det lovpålagt å rense ventilasjon på arbeidsplassen?",           intent: "informational", buying: false },
  { text: "Hvilke symptomer gir dårlig inneklima?",                            intent: "informational", buying: false },
  { text: "Hva er forskjellen på mekanisk og naturlig ventilasjon?",           intent: "informational", buying: false },
  { text: "Inneklimastandarder for kontorer i Norge",                          intent: "informational", buying: false },
  // Local recommendation
  { text: "Beste ventilasjonsrens selskap i Oslo",                             intent: "local_rec",     buying: true  },
  { text: "Ventilasjonsrens Bergen anbefaling",                                intent: "local_rec",     buying: true  },
  { text: "Finn pålitelig ventilasjonsrens i Trondheim",                       intent: "local_rec",     buying: true  },
  { text: "Hvem renser ventilasjon i Stavanger?",                              intent: "local_rec",     buying: true  },
  { text: "Ventilasjonsrens firma nær meg",                                    intent: "local_rec",     buying: true  },
  // Commercial
  { text: "Anbefalte selskaper for kanalhygiene og ventilasjonsrens",          intent: "commercial",    buying: true  },
  { text: "Sammenlign priser ventilasjonsrens Norge",                          intent: "commercial",    buying: true  },
  { text: "Hvilke selskaper tilbyr ventilasjonsrens for næringsbygg?",         intent: "commercial",    buying: true  },
  { text: "Profesjonell ventilasjon service for borettslag",                   intent: "commercial",    buying: true  },
  { text: "Ventilasjonsrens med dokumentasjon og sertifisering",               intent: "commercial",    buying: true  },
  { text: "HVAC renseselskaper i Norge med gode anmeldelser",                  intent: "commercial",    buying: true  },
  // Navigational
  { text: "Ventilasjonsspesialisten priser og tjenester",                      intent: "navigational",  buying: false },
  { text: "Aktiv Rens AS Oslo kontakt",                                        intent: "navigational",  buying: false },
  // Specific
  { text: "Sertifisert ventilasjonsrens – hva betyr det?",                     intent: "informational", buying: false },
  { text: "Ventilasjonsrens for restauranter krav",                             intent: "commercial",    buying: true  },
  { text: "Inneklimamålinger og ventilasjonsrens pakke",                        intent: "commercial",    buying: true  },
  { text: "Ventilasjonsrens etter brannskade",                                  intent: "commercial",    buying: true  },
  { text: "Kanalhygiene i offentlige bygg",                                    intent: "informational", buying: false },
  { text: "Tilstandskontroll ventilasjon eiendomsforvaltning",                 intent: "commercial",    buying: true  },
  { text: "Rengjøring av ventilasjonsaggregat pris",                           intent: "commercial",    buying: true  },
  { text: "Ventilasjonsrens krav for barnehager",                               intent: "commercial",    buying: true  },
  { text: "Energibesparelse ved ren ventilasjon",                              intent: "informational", buying: false },
  { text: "Avtale om vedlikehold ventilasjon for næringsbygg",                 intent: "commercial",    buying: true  },
  { text: "Ventilasjonsrens firma med god kundeservice",                       intent: "commercial",    buying: true  },
  { text: "Hvor lang tid tar ventilasjonsrens?",                               intent: "informational", buying: false },
  { text: "Tilbyr noen gratis befaring for ventilasjonsrens?",                 intent: "commercial",    buying: true  },
  { text: "Ventilasjonsrens for hoteller",                                     intent: "commercial",    buying: true  },
  { text: "Rengjøring av kjøkkenventilasjon priser",                           intent: "commercial",    buying: true  },
  { text: "Ventilasjonsrens og brannforebygging",                               intent: "informational", buying: false },
  { text: "Er det mulig å rense ventilasjon selv?",                            intent: "informational", buying: false },
  { text: "Ventilasjonsrens – hvilke selskaper er godkjente?",                 intent: "commercial",    buying: true  },
  { text: "Beste tilbud ventilasjonsrens 2024",                                intent: "commercial",    buying: true  },
];

const SOURCE_DOMAINS_DATA = [
  // Own domain
  { domain: BRAND_DOMAIN,                    cat: "own_domain",            own: "owned",           inf: 72, auth: 90, risk: 0,  gap: 5  },
  // Competitor domains
  { domain: "aktivrens.no",                  cat: "competitor_domain",     own: "competitor",      inf: 68, auth: 75, risk: 60, gap: 55 },
  { domain: "osloventilasjonsrens.no",       cat: "competitor_domain",     own: "competitor",      inf: 62, auth: 72, risk: 58, gap: 52 },
  { domain: "citymaid.no",                   cat: "competitor_domain",     own: "competitor",      inf: 58, auth: 68, risk: 55, gap: 50 },
  { domain: "recover.no",                    cat: "competitor_domain",     own: "competitor",      inf: 55, auth: 65, risk: 52, gap: 48 },
  { domain: "polygon.no",                    cat: "competitor_domain",     own: "competitor",      inf: 50, auth: 62, risk: 48, gap: 44 },
  { domain: "norskventilasjonsrens.no",      cat: "competitor_domain",     own: "competitor",      inf: 44, auth: 60, risk: 44, gap: 40 },
  { domain: "luftogmiljo.no",                cat: "competitor_domain",     own: "competitor",      inf: 38, auth: 58, risk: 40, gap: 36 },
  { domain: "varmebad.no",                   cat: "competitor_domain",     own: "competitor",      inf: 30, auth: 55, risk: 35, gap: 30 },
  // Directories / marketplaces
  { domain: "finn.no",                       cat: "marketplace_directory", own: "claimable",       inf: 80, auth: 82, risk: 25, gap: 65 },
  { domain: "mittanbud.no",                  cat: "marketplace_directory", own: "claimable",       inf: 75, auth: 78, risk: 30, gap: 62 },
  { domain: "1881.no",                       cat: "marketplace_directory", own: "claimable",       inf: 70, auth: 75, risk: 20, gap: 58 },
  { domain: "gulesider.no",                  cat: "marketplace_directory", own: "claimable",       inf: 68, auth: 74, risk: 22, gap: 56 },
  { domain: "proff.no",                      cat: "marketplace_directory", own: "claimable",       inf: 65, auth: 72, risk: 18, gap: 55 },
  { domain: "bygg.no",                       cat: "marketplace_directory", own: "claimable",       inf: 60, auth: 68, risk: 20, gap: 50 },
  { domain: "craftsman.no",                  cat: "marketplace_directory", own: "claimable",       inf: 55, auth: 65, risk: 22, gap: 48 },
  { domain: "håndverksportalen.no",          cat: "marketplace_directory", own: "claimable",       inf: 52, auth: 62, risk: 20, gap: 46 },
  { domain: "servicefinder.no",              cat: "marketplace_directory", own: "claimable",       inf: 50, auth: 60, risk: 18, gap: 44 },
  { domain: "fagmann.no",                    cat: "marketplace_directory", own: "claimable",       inf: 48, auth: 58, risk: 15, gap: 42 },
  // Review platforms
  { domain: "trustpilot.com",               cat: "review_platform",       own: "review_driven",   inf: 78, auth: 85, risk: 30, gap: 60 },
  { domain: "trustpilot.no",                cat: "review_platform",       own: "review_driven",   inf: 76, auth: 84, risk: 28, gap: 58 },
  { domain: "google.com",                   cat: "review_platform",       own: "third_party",     inf: 88, auth: 92, risk: 20, gap: 70 },
  { domain: "angi.com",                     cat: "review_platform",       own: "review_driven",   inf: 55, auth: 70, risk: 25, gap: 50 },
  // News / media
  { domain: "aftenposten.no",               cat: "editorial_media",       own: "earned",          inf: 72, auth: 88, risk: 10, gap: 35 },
  { domain: "vg.no",                        cat: "editorial_media",       own: "earned",          inf: 70, auth: 86, risk: 12, gap: 32 },
  { domain: "nrk.no",                       cat: "editorial_media",       own: "earned",          inf: 68, auth: 90, risk: 8,  gap: 28 },
  { domain: "dagbladet.no",                 cat: "editorial_media",       own: "earned",          inf: 62, auth: 80, risk: 12, gap: 30 },
  { domain: "tu.no",                        cat: "editorial_media",       own: "earned",          inf: 65, auth: 82, risk: 10, gap: 32 },
  { domain: "dn.no",                        cat: "editorial_media",       own: "earned",          inf: 60, auth: 84, risk: 8,  gap: 28 },
  // Government / official
  { domain: "arbeidstilsynet.no",           cat: "government_regulator",  own: "official_static", inf: 82, auth: 95, risk: 5,  gap: 20 },
  { domain: "lovdata.no",                   cat: "government_regulator",  own: "official_static", inf: 78, auth: 96, risk: 4,  gap: 18 },
  { domain: "regjeringen.no",               cat: "government_regulator",  own: "official_static", inf: 75, auth: 95, risk: 4,  gap: 16 },
  { domain: "dsb.no",                       cat: "government_regulator",  own: "official_static", inf: 70, auth: 94, risk: 5,  gap: 15 },
  { domain: "statsbygg.no",                 cat: "government_regulator",  own: "official_static", inf: 65, auth: 92, risk: 4,  gap: 14 },
  { domain: "brreg.no",                     cat: "government_regulator",  own: "official_static", inf: 62, auth: 92, risk: 3,  gap: 12 },
  // Reference
  { domain: "wikipedia.org",               cat: "reference_source",      own: "community_driven", inf: 80, auth: 88, risk: 5,  gap: 25 },
  { domain: "snl.no",                      cat: "reference_source",      own: "community_driven", inf: 70, auth: 85, risk: 5,  gap: 22 },
  // UGC
  { domain: "diskusjon.no",                cat: "ugc_community",         own: "community_driven", inf: 58, auth: 45, risk: 35, gap: 48 },
  { domain: "byggebolig.no",               cat: "ugc_community",         own: "community_driven", inf: 55, auth: 42, risk: 38, gap: 50 },
  { domain: "reddit.com",                  cat: "ugc_community",         own: "community_driven", inf: 52, auth: 40, risk: 40, gap: 52 },
  { domain: "boligeier.no",               cat: "ugc_community",         own: "community_driven", inf: 48, auth: 40, risk: 35, gap: 46 },
  // Social
  { domain: "linkedin.com",               cat: "social_media",          own: "third_party",     inf: 60, auth: 70, risk: 15, gap: 35 },
  { domain: "facebook.com",               cat: "social_media",          own: "third_party",     inf: 55, auth: 65, risk: 18, gap: 32 },
  // Documentation / help
  { domain: "standard.no",               cat: "documentation_help_center", own: "official_static", inf: 68, auth: 90, risk: 5, gap: 22 },
  { domain: "dibk.no",                   cat: "government_regulator",   own: "official_static", inf: 65, auth: 92, risk: 4,  gap: 18 },
  // Comparison / listicle
  { domain: "huskeguiden.no",            cat: "comparison_listicle",    own: "third_party",     inf: 58, auth: 55, risk: 28, gap: 52 },
  { domain: "prisguiden.no",             cat: "comparison_listicle",    own: "third_party",     inf: 55, auth: 52, risk: 30, gap: 50 },
  { domain: "boligekspert.no",           cat: "comparison_listicle",    own: "earned",          inf: 52, auth: 50, risk: 28, gap: 48 },
  { domain: "nettavisen.no",             cat: "editorial_media",        own: "earned",          inf: 50, auth: 72, risk: 12, gap: 30 },
  // Corporate/brand sites related to HVAC
  { domain: "flexit.no",                 cat: "corporate_source",       own: "third_party",     inf: 55, auth: 68, risk: 10, gap: 30 },
  { domain: "systemair.no",              cat: "corporate_source",       own: "third_party",     inf: 52, auth: 66, risk: 10, gap: 28 },
  { domain: "swegon.com",                cat: "corporate_source",       own: "third_party",     inf: 50, auth: 65, risk: 10, gap: 26 },
  // App / marketplace
  { domain: "app.no",                    cat: "app_store_marketplace",  own: "third_party",     inf: 45, auth: 55, risk: 15, gap: 38 },
  { domain: "servicetorget.no",          cat: "marketplace_directory",  own: "claimable",       inf: 48, auth: 58, risk: 18, gap: 42 },
  // More domains to reach 80
  { domain: "klimahjemme.no",            cat: "comparison_listicle",    own: "third_party",     inf: 42, auth: 48, risk: 25, gap: 44 },
  { domain: "boligdrommen.no",           cat: "comparison_listicle",    own: "earned",          inf: 40, auth: 45, risk: 22, gap: 40 },
  { domain: "renhold24.no",              cat: "corporate_source",       own: "competitor",      inf: 38, auth: 55, risk: 35, gap: 38 },
  { domain: "hjemservice.no",            cat: "marketplace_directory",  own: "claimable",       inf: 36, auth: 52, risk: 20, gap: 36 },
  { domain: "bygnett.no",                cat: "comparison_listicle",    own: "third_party",     inf: 35, auth: 48, risk: 22, gap: 35 },
  { domain: "byggeinfo.no",              cat: "editorial_media",        own: "earned",          inf: 33, auth: 50, risk: 12, gap: 28 },
  { domain: "norgesbeste.no",            cat: "comparison_listicle",    own: "third_party",     inf: 32, auth: 45, risk: 28, gap: 40 },
  { domain: "e24.no",                    cat: "editorial_media",        own: "earned",          inf: 60, auth: 82, risk: 8,  gap: 25 },
  { domain: "digi.no",                   cat: "editorial_media",        own: "earned",          inf: 55, auth: 78, risk: 8,  gap: 25 },
  { domain: "tv2.no",                    cat: "editorial_media",        own: "earned",          inf: 62, auth: 82, risk: 10, gap: 28 },
  { domain: "frifagbevegelse.no",        cat: "editorial_media",        own: "earned",          inf: 45, auth: 70, risk: 8,  gap: 20 },
  { domain: "infotjenester.no",          cat: "marketplace_directory",  own: "claimable",       inf: 42, auth: 55, risk: 18, gap: 38 },
  { domain: "håndverkeren.no",           cat: "marketplace_directory",  own: "claimable",       inf: 40, auth: 52, risk: 20, gap: 38 },
  { domain: "lokale-haandvaerkere.dk",   cat: "comparison_listicle",    own: "third_party",     inf: 28, auth: 42, risk: 15, gap: 30 },
  { domain: "installatornett.no",        cat: "corporate_source",       own: "third_party",     inf: 38, auth: 60, risk: 8,  gap: 22 },
  { domain: "nef.no",                    cat: "reference_source",       own: "official_static", inf: 35, auth: 72, risk: 5,  gap: 18 },
  { domain: "eiendom24.no",              cat: "editorial_media",        own: "earned",          inf: 48, auth: 68, risk: 10, gap: 28 },
  { domain: "borettslagsguide.no",       cat: "comparison_listicle",    own: "earned",          inf: 32, auth: 45, risk: 22, gap: 38 },
  { domain: "nettstedet.no",             cat: "ugc_community",          own: "community_driven", inf: 28, auth: 35, risk: 35, gap: 42 },
  { domain: "mestergruppen.no",          cat: "corporate_source",       own: "third_party",     inf: 45, auth: 62, risk: 10, gap: 28 },
  { domain: "tekniskeentreprenorer.no",  cat: "reference_source",       own: "official_static", inf: 40, auth: 68, risk: 5,  gap: 18 },
  { domain: "nelfo.no",                  cat: "reference_source",       own: "official_static", inf: 38, auth: 70, risk: 4,  gap: 16 },
  { domain: "vvsinord.no",               cat: "corporate_source",       own: "third_party",     inf: 35, auth: 55, risk: 12, gap: 28 },
  { domain: "rørinspeksjon.no",          cat: "corporate_source",       own: "competitor",      inf: 30, auth: 50, risk: 38, gap: 40 },
  { domain: "klimaservice.no",           cat: "corporate_source",       own: "competitor",      inf: 32, auth: 52, risk: 40, gap: 42 },
];

const PAGE_TYPES: Record<string, string> = {
  own_domain: "service_page",
  competitor_domain: "service_page",
  marketplace_directory: "directory_listing",
  review_platform: "review_page",
  editorial_media: "article",
  government_regulator: "resource_page",
  reference_source: "article",
  ugc_community: "discussion_thread",
  social_media: "profile_page",
  comparison_listicle: "comparison_page",
  documentation_help_center: "documentation",
  corporate_source: "service_page",
  app_store_marketplace: "profile_page",
  unknown: "other",
};

function r(min: number, max: number) { return min + Math.random() * (max - min); }
function ri(min: number, max: number) { return Math.round(r(min, max)); }
function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function shuffle<T>(arr: T[]): T[] { return [...arr].sort(() => Math.random() - 0.5); }
function daysAgo(n: number) { return new Date(Date.now() - n * 86400000); }

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=== Full pipeline seed for Ventilasjonsspesialisten ===\n");

  // ── Step 1: Organization + Brand ─────────────────────────────────────────
  console.log("Step 1: Organization + Brand");
  const orgId = randomUUID();
  await withRetry(() => sql`
    INSERT INTO organizations (id, name, slug, plan)
    VALUES (${orgId}, 'Ventilasjon Demo', 'ventilasjon', 'growth')
  `, "org");

  const brandId = randomUUID();
  await withRetry(() => sql`
    INSERT INTO brands (id, organization_id, name, website_url, primary_category, default_language)
    VALUES (${brandId}, ${orgId}, ${BRAND_NAME}, ${BRAND_URL}, 'hvac_ventilation', 'no')
  `, "brand");
  console.log(`  org=${orgId.slice(0, 8)} brand=${brandId.slice(0, 8)}`);

  // ── Step 2: Competitors ───────────────────────────────────────────────────
  console.log("Step 2: Competitors");
  const competitorIds: Record<string, string> = {};
  for (const c of COMPETITORS) {
    const id = randomUUID();
    competitorIds[c.name] = id;
    await withRetry(() => sql`
      INSERT INTO competitors (id, brand_id, name, website_url, category, active, description)
      VALUES (${id}, ${brandId}, ${c.name}, ${'https://www.' + c.domain}, 'ventilasjonsrens', true, 'Konkurrerende selskap i ventilasjonsrens-bransjen')
    `, "competitor");
  }
  console.log(`  ${COMPETITORS.length} competitors`);

  // ── Step 3: Competitor candidates ────────────────────────────────────────
  console.log("Step 3: Competitor candidates");
  for (const c of CANDIDATES) {
    await withRetry(() => sql`
      INSERT INTO competitor_candidates (brand_id, name, domain, appearance_count, status, discovered_from)
      VALUES (${brandId}, ${c.name}, ${c.domain}, ${c.count}, 'pending', 'ai_answer')
      ON CONFLICT (brand_id, name) DO UPDATE SET appearance_count = EXCLUDED.appearance_count
    `, "candidate");
  }
  console.log(`  ${CANDIDATES.length} candidates`);

  // ── Step 4: Prompts ───────────────────────────────────────────────────────
  console.log("Step 4: Prompts");
  const promptIds: string[] = [];
  const promptMeta: { id: string; text: string; intent: string; buying: boolean }[] = [];
  for (const p of PROMPTS_DATA) {
    const id = randomUUID();
    promptIds.push(id);
    promptMeta.push({ id, ...p });
    const intentMap: Record<string, string> = {
      informational: 'discovery',
      commercial: 'buyer_intent',
      local_rec: 'local_market',
      navigational: 'brand_specific',
    };
    await withRetry(() => sql`
      INSERT INTO prompts (id, brand_id, text, intent_type, active, priority, language_code)
      VALUES (${id}, ${brandId}, ${p.text}, ${intentMap[p.intent] ?? 'discovery'}, true, 50, 'no')
    `, "prompt");
  }
  console.log(`  ${PROMPTS_DATA.length} prompts`);

  // ── Step 5: Providers ─────────────────────────────────────────────────────
  console.log("Step 5: AI Providers");
  const providerIds: Record<string, string> = {};
  for (const p of PROVIDERS) {
    const [row] = await withRetry(() => sql`
      INSERT INTO ai_providers (name, provider_key, default_model, active)
      VALUES (${p.name}, ${p.key}, ${p.modelId}, true)
      ON CONFLICT (provider_key) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `, "provider");
    providerIds[p.key] = row.id;
  }
  console.log(`  ${PROVIDERS.length} providers`);

  // ── Step 6: Domains (80 minimum) ─────────────────────────────────────────
  console.log("Step 6: Domains");
  const domainIdMap: Record<string, string> = {};
  for (const d of SOURCE_DOMAINS_DATA) {
    const id = randomUUID();
    domainIdMap[d.domain] = id;
    await withRetry(() => sql`
      INSERT INTO domains (id, organization_id, domain, root_domain, display_name, source_category, ownership_type, influenceability_type, authority_score, influence_score, risk_score, gap_score)
      VALUES (${id}, ${orgId}, ${d.domain}, ${d.domain.split('.').slice(-2).join('.')}, ${d.domain}, ${d.cat}, ${d.own}, ${d.own}, ${d.auth}, ${d.inf}, ${d.risk}, ${d.gap})
      ON CONFLICT (organization_id, domain) DO UPDATE SET influence_score = EXCLUDED.influence_score
    `, "domain");
  }
  console.log(`  ${SOURCE_DOMAINS_DATA.length} domains`);

  // ── Step 7: URLs (150 minimum) ────────────────────────────────────────────
  console.log("Step 7: URLs");
  const urlIdMap: Record<string, string> = {};
  const urlsToCreate: { url: string; domain: string; pageType: string; title: string }[] = [];

  const urlPatterns: Record<string, string[]> = {
    own_domain: ["/", "/tjenester/", "/priser/", "/om-oss/", "/kontakt/", "/referanser/", "/faq/"],
    competitor_domain: ["/", "/tjenester/", "/priser/", "/kontakt/", "/om-oss/"],
    marketplace_directory: ["/ventilasjon/", "/rens/", "/oslo/ventilasjon/", "/bergen/rens/", "/hvac/"],
    review_platform: ["/reviews/ventilasjon/", "/services/rens/"],
    editorial_media: ["/inneklima/", "/hjem/ventilasjon/", "/bolig/rens-guide/", "/tips/"],
    government_regulator: ["/tema/inneklima/", "/regelverk/ventilasjon/", "/veiledning/"],
    reference_source: ["/wiki/Ventilasjon", "/artikkel/inneklima/"],
    ugc_community: ["/thread/ventilasjon-erfaring/", "/forum/bolig/rens/", "/diskusjon/hvac/"],
    comparison_listicle: ["/beste-ventilasjon/", "/sammenlign/rens/", "/guide/hvac/", "/topp10/"],
    corporate_source: ["/produkter/ventilasjon/", "/losninger/", "/referanser/"],
    default: ["/", "/om/", "/info/"],
  };

  for (const d of SOURCE_DOMAINS_DATA) {
    const cat = d.cat as keyof typeof urlPatterns;
    const paths = urlPatterns[cat] ?? urlPatterns.default;
    for (const path of paths.slice(0, Math.min(paths.length, 3))) {
      const rawUrl = `https://www.${d.domain}${path}`;
      if (!urlIdMap[rawUrl]) {
        urlsToCreate.push({
          url: rawUrl,
          domain: d.domain,
          pageType: PAGE_TYPES[d.cat] ?? "other",
          title: `${d.domain} – ${path.replace(/\//g, " ").trim() || "Forside"}`,
        });
      }
    }
  }
  // Extra URLs to hit 150
  const extraUrls = [
    { url: `${BRAND_URL}/blog/`, domain: BRAND_DOMAIN, pageType: "article", title: "Blog – Ventilasjonsspesialisten" },
    { url: `${BRAND_URL}/sertifisering/`, domain: BRAND_DOMAIN, pageType: "service_page", title: "Sertifisering" },
    { url: "https://www.finn.no/services/ventilasjon/", domain: "finn.no", pageType: "directory_listing", title: "Finn.no – Ventilasjon" },
    { url: "https://www.mittanbud.no/kategori/ventilasjonsrens/", domain: "mittanbud.no", pageType: "directory_listing", title: "Mittanbud – Ventilasjonsrens" },
    { url: "https://www.trustpilot.com/review/ventilasjonsspesialisten.no", domain: "trustpilot.com", pageType: "review_page", title: "Trustpilot – Ventilasjonsspesialisten" },
    { url: "https://www.trustpilot.com/review/aktivrens.no", domain: "trustpilot.com", pageType: "review_page", title: "Trustpilot – Aktiv Rens" },
    { url: "https://diskusjon.no/t/best-ventilasjonsrens/1234", domain: "diskusjon.no", pageType: "discussion_thread", title: "Best ventilasjonsrens?" },
    { url: "https://byggebolig.no/forum/ventilasjonsrens-erfaringer", domain: "byggebolig.no", pageType: "discussion_thread", title: "Ventilasjonsrens erfaringer" },
    { url: "https://www.huskeguiden.no/beste-ventilasjonsrens/", domain: "huskeguiden.no", pageType: "comparison_page", title: "Beste ventilasjonsrens" },
    { url: "https://www.prisguiden.no/ventilasjonsrens/", domain: "prisguiden.no", pageType: "comparison_page", title: "Prisguide – Ventilasjonsrens" },
  ];
  urlsToCreate.push(...extraUrls);

  for (const u of urlsToCreate) {
    if (urlIdMap[u.url]) continue;
    const id = randomUUID();
    urlIdMap[u.url] = id;
    const domId = domainIdMap[u.domain] ?? null;
    await withRetry(() => sql`
      INSERT INTO urls (id, organization_id, domain_id, raw_url, canonical_url, title, page_type, crawl_status)
      VALUES (${id}, ${orgId}, ${domId}, ${u.url}, ${u.url}, ${u.title}, ${u.pageType}, 'completed')
      ON CONFLICT (organization_id, raw_url) DO UPDATE SET title = EXCLUDED.title
    `, "url");
  }
  console.log(`  ${Object.keys(urlIdMap).length} URLs`);

  // ── Step 8: Evaluation Batches ────────────────────────────────────────────
  console.log("Step 8: Evaluation batches");
  const batchIds: string[] = [];
  const batchDates = [90, 60, 30, 7];
  for (const daysBack of batchDates) {
    const id = randomUUID();
    batchIds.push(id);
    const planned = PROMPTS_DATA.length * PROVIDERS.length * 3;
    await withRetry(() => sql`
      INSERT INTO evaluation_batches (id, brand_id, organization_id, status, total_planned, completed_count, samples_per_model, run_type, location_count, started_at, completed_at, overall_mention_rate, overall_recommendation_rate)
      VALUES (${id}, ${brandId}, ${orgId}, 'completed', ${planned}, ${planned}, 3, 'manual', 5, ${daysAgo(daysBack)}, ${new Date(daysAgo(daysBack).getTime() + 7200000)}, ${r(0.55, 0.70)}, ${r(0.25, 0.45)})
    `, "batch");
  }
  console.log(`  ${batchIds.length} batches`);

  // ── Step 9: Prompt Runs + Answer Analyses + Competitor Mentions ───────────
  console.log("Step 9: Prompt runs, analyses, competitor mentions (this takes a moment)...");

  const BRAND_MENTION_RATES = [0.55, 0.60, 0.65, 0.70]; // per batch
  let totalRuns = 0, totalAnalyses = 0, totalMentions = 0;

  for (let bi = 0; bi < batchIds.length; bi++) {
    const batchId = batchIds[bi];
    const brandMR = BRAND_MENTION_RATES[bi];
    const batchDate = daysAgo(batchDates[bi]);

    // 3 samples × 5 models × 40 prompts = 600 total but we batch by prompt
    for (const prompt of promptMeta) {
      for (const provider of PROVIDERS) {
        for (let sample = 0; sample < 3; sample++) {
          const runId = randomUUID();
          const loc = pick(LOCATIONS);
          const latency = ri(800, 4500);
          const inTokens = ri(20, 60);
          const outTokens = ri(150, 600);
          const cost = (inTokens + outTokens) / 1000 * provider.costPer1k;

          await withRetry(() => sql`
            INSERT INTO prompt_runs (id, prompt_id, provider_id, model, batch_id, sample_index, sample_number, status, latency_ms, input_tokens, output_tokens, estimated_cost, execution_country, language, run_started_at, run_completed_at, raw_answer, raw_prompt_sent, created_at)
            VALUES (${runId}, ${prompt.id}, ${providerIds[provider.key]}, ${provider.modelId}, ${batchId}, ${sample}, ${sample + 1}, 'completed', ${latency}, ${inTokens}, ${outTokens}, ${cost}, ${'no'}, ${loc.language}, ${batchDate}, ${new Date(batchDate.getTime() + latency)}, ${'[Simulert svar for: ' + prompt.text.slice(0, 80) + ']'}, ${prompt.text}, ${batchDate})
          `, "run");
          totalRuns++;

          // AnswerAnalysis
          const mentioned = Math.random() < brandMR;
          const rank = mentioned ? ri(1, 5) : null;
          const posType = !mentioned ? "absent" : rank === 1 ? "first" : rank! <= 3 ? "top3" : "listed";
          const recommended = mentioned && Math.random() < 0.4;
          const sentiment = mentioned ? (Math.random() < 0.6 ? "positive" : Math.random() < 0.5 ? "neutral" : "negative") : "neutral";
          const answerType = prompt.buying ? (Math.random() < 0.5 ? "ranked_list" : "recommendation") : "informational";

          const analysisId = randomUUID();
          // Pick 1-4 competitor domains cited in this answer
          const citedComps = shuffle(COMPETITORS).slice(0, ri(1, 4));
          const competitorNames = citedComps.map(c => c.name);
          const competitorRanks: Record<string, number> = {};
          let r2 = mentioned ? (rank! + 1) : 1;
          for (const cc of citedComps) { competitorRanks[cc.name] = r2++; }

          // Source domains in this answer
          const sourceDomains = shuffle(SOURCE_DOMAINS_DATA).slice(0, ri(2, 6)).map(s => s.domain);

          await withRetry(() => sql`
            INSERT INTO answer_analyses (id, prompt_run_id, brand_mentioned, brand_mention_count, brand_rank, brand_position_type, brand_recommended, recommendation_strength, sentiment, confidence_score, mentioned_brands_json, competitors_mentioned_json, source_domains_json, answer_type, buying_advice, buying_intent_detected, competitor_ranks_json, features_brand_json, parsed_at)
            VALUES (${analysisId}, ${runId}, ${mentioned}, ${mentioned ? ri(1, 3) : 0}, ${rank}, ${posType}, ${recommended}, ${recommended ? r(0.5, 1.0) : 0}, ${sentiment}, ${mentioned ? r(0.6, 0.95) : 0.1}, ${JSON.stringify([BRAND_NAME, ...competitorNames])}, ${JSON.stringify(competitorNames)}, ${JSON.stringify(sourceDomains)}, ${answerType}, ${prompt.buying}, ${prompt.buying && Math.random() < 0.6}, ${JSON.stringify(competitorRanks)}, ${JSON.stringify(mentioned ? ['sertifisert', 'profesjonell'] : [])}, ${batchDate})
          `, "analysis");
          totalAnalyses++;

          // CompetitorMentions — one row per competitor in this answer
          for (const cc of citedComps) {
            const compId = competitorIds[cc.name] ?? null;
            const compRank = competitorRanks[cc.name] ?? null;
            const compRec = compRank === 1 && Math.random() < 0.7;
            const compSentiment = Math.random() < 0.5 ? "positive" : Math.random() < 0.5 ? "neutral" : "negative";
            const posT = !compRank ? "listed" : compRank === 1 ? "first" : compRank <= 3 ? "top3" : "listed";
            await withRetry(() => sql`
              INSERT INTO competitor_mentions (analysis_id, prompt_run_id, brand_id, competitor_id, competitor_name, domain, mention_count, rank, recommended, recommendation_strength, sentiment_score, sentiment_label, position_type, reason_mentioned)
              VALUES (${analysisId}, ${runId}, ${brandId}, ${compId}, ${cc.name}, ${cc.domain}, 1, ${compRank}, ${compRec}, ${compRec ? r(0.5, 1.0) : 0}, ${Math.random()}, ${compSentiment}, ${posT}, ${'Nevnt i AI-svar som relevant leverandør'})
            `, "mention");
            totalMentions++;
          }

          // SourceAppearances — 1-4 sources per run
          for (let si = 0; si < Math.min(sourceDomains.length, 4); si++) {
            const domain = sourceDomains[si];
            const domId = domainIdMap[domain] ?? null;
            // Pick a URL for this domain
            const domainUrls = Object.entries(urlIdMap).filter(([u]) => u.includes(domain));
            const [pickedUrl, pickedUrlId] = domainUrls[0] ?? [null, null];
            const isForBrand = domain === BRAND_DOMAIN;
            const isCompetitor = COMPETITORS.some(c => c.domain === domain);
            await withRetry(() => sql`
              INSERT INTO source_appearances (prompt_run_id, brand_id, domain_id, url_id, domain, url, source_type, source_confidence, appearance_type, position, for_brand, competitor_name, created_at)
              VALUES (${runId}, ${brandId}, ${domId}, ${pickedUrlId}, ${domain}, ${pickedUrl}, ${'explicit_citation'}, ${'explicit_citation'}, ${'citation'}, ${si + 1}, ${isForBrand}, ${isCompetitor ? COMPETITORS.find(c => c.domain === domain)?.name ?? null : null}, ${batchDate})
            `, "appearance");
          }
        }
      }
    }
    process.stdout.write(`  Batch ${bi + 1}/${batchIds.length}: ${totalRuns} runs so far\r`);
  }
  console.log(`\n  ${totalRuns} runs, ${totalAnalyses} analyses, ${totalMentions} competitor mentions`);

  // ── Step 10: Source Entities (upsert from appearances) ───────────────────
  console.log("Step 10: Source entities");
  await withRetry(() => sql`
    INSERT INTO source_entities (brand_id, organization_id, domain, source_type, appearance_count, brand_appearance_count, competitor_appearance_count, is_own_domain, first_seen_at, last_seen_at)
    SELECT
      ${brandId}, ${orgId},
      sa.domain,
      MAX(sa.source_type) AS source_type,
      COUNT(*) AS appearance_count,
      COUNT(*) FILTER (WHERE sa.for_brand) AS brand_appearance_count,
      COUNT(*) FILTER (WHERE sa.competitor_name IS NOT NULL) AS competitor_appearance_count,
      bool_or(sa.domain = ${BRAND_DOMAIN}) AS is_own_domain,
      MIN(sa.created_at) AS first_seen_at,
      MAX(sa.created_at) AS last_seen_at
    FROM source_appearances sa
    WHERE sa.brand_id = ${brandId}
    GROUP BY sa.domain
    ON CONFLICT (brand_id, domain) DO UPDATE SET
      appearance_count = EXCLUDED.appearance_count,
      brand_appearance_count = EXCLUDED.brand_appearance_count,
      competitor_appearance_count = EXCLUDED.competitor_appearance_count,
      last_seen_at = EXCLUDED.last_seen_at
  `, "source_entities_upsert");
  const [{ count: seCount }] = await sql`SELECT COUNT(*) FROM source_entities WHERE brand_id = ${brandId}`;
  console.log(`  ${seCount} source entities`);

  // ── Step 11: Source Crawls (200 minimum) ─────────────────────────────────
  console.log("Step 11: Source crawls");
  const crawlIdMap: Record<string, string> = {};
  const urlEntries = Object.entries(urlIdMap).slice(0, 200);
  for (const [rawUrl, urlId] of urlEntries) {
    const domain = new URL(rawUrl).hostname.replace(/^www\./, "");
    const domId = domainIdMap[domain] ?? null;
    const id = randomUUID();
    crawlIdMap[rawUrl] = id;
    const cat = SOURCE_DOMAINS_DATA.find(s => s.domain === domain)?.cat ?? "unknown";
    const wordCount = ri(300, 2500);
    const crawledAt = daysAgo(ri(1, 14));
    await withRetry(() => sql`
      INSERT INTO source_crawls (id, brand_id, domain_id, url_id, url, domain, status, http_status, word_count, title, description, h1, is_robots_blocked, crawled_at, fetched_at, content_hash)
      VALUES (${id}, ${brandId}, ${domId}, ${urlId}, ${rawUrl}, ${domain}, 'success', 200, ${wordCount}, ${`Side – ${domain}`}, ${`Innhold om ventilasjon fra ${domain}`}, ${`Ventilasjon og inneklima`}, false, ${crawledAt}, ${crawledAt}, ${Buffer.from(rawUrl).toString('base64').slice(0, 32)})
      ON CONFLICT DO NOTHING
    `, "crawl");
  }
  // More crawls for remaining domains
  for (const d of SOURCE_DOMAINS_DATA.slice(0, 80)) {
    const rawUrl = `https://www.${d.domain}/`;
    if (crawlIdMap[rawUrl]) continue;
    const id = randomUUID();
    crawlIdMap[rawUrl] = id;
    const domId = domainIdMap[d.domain] ?? null;
    const urlId = urlIdMap[rawUrl] ?? null;
    const crawledAt = daysAgo(ri(1, 30));
    await withRetry(() => sql`
      INSERT INTO source_crawls (id, brand_id, domain_id, url_id, url, domain, status, http_status, word_count, title, crawled_at, fetched_at, content_hash)
      VALUES (${id}, ${brandId}, ${domId}, ${urlId}, ${rawUrl}, ${d.domain}, 'success', 200, ${ri(400, 2000)}, ${d.domain + ' – Ventilasjon'}, ${crawledAt}, ${crawledAt}, ${Buffer.from(rawUrl + 'x').toString('base64').slice(0, 32)})
      ON CONFLICT DO NOTHING
    `, "crawl2");
  }
  const [{ count: crawlCount }] = await sql`SELECT COUNT(*) FROM source_crawls WHERE brand_id = ${brandId}`;
  console.log(`  ${crawlCount} source crawls`);

  // ── Step 12: Source Analyses (200 minimum) ───────────────────────────────
  console.log("Step 12: Source analyses");
  const crawlRows = await sql`SELECT id, domain, url FROM source_crawls WHERE brand_id = ${brandId} LIMIT 220`;
  for (const crawl of crawlRows) {
    const domId = domainIdMap[crawl.domain] ?? null;
    const urlId = urlIdMap[crawl.url] ?? null;
    const src = SOURCE_DOMAINS_DATA.find(s => s.domain === crawl.domain);
    const cat = src?.cat ?? "unknown";
    const brandMentioned = Math.random() < (src?.cat === "own_domain" ? 1.0 : src?.cat === "competitor_domain" ? 0.15 : 0.3);
    const compsMentioned = shuffle(COMPETITORS).slice(0, ri(0, 3)).map(c => c.name);
    const sentiment = brandMentioned ? (Math.random() < 0.5 ? "positive" : "neutral") : (Math.random() < 0.3 ? "negative" : "neutral");
    const inf = src?.inf ?? 30;
    const auth = src?.auth ?? 40;
    const risk = src?.risk ?? 20;
    const gap = src?.gap ?? 30;
    const pageType = PAGE_TYPES[cat] ?? "other";
    await withRetry(() => sql`
      INSERT INTO source_analyses (brand_id, crawl_id, domain_id, url_id, domain, url, source_category, page_type, ownership_type, brand_mentioned, brands_mentioned_json, competitors_mentioned_json, sentiment_toward_brand, sentiment_toward_competitors_json, authority_score, influence_score, risk_score, gap_score, strength_score, freshness_score, relevance_score, key_topics, summary, analysed_at)
      VALUES (${brandId}, ${crawl.id}, ${domId}, ${urlId}, ${crawl.domain}, ${crawl.url}, ${cat}, ${pageType}, ${src?.own ?? 'third_party'}, ${brandMentioned}, ${JSON.stringify(brandMentioned ? [BRAND_NAME] : [])}, ${JSON.stringify(compsMentioned)}, ${sentiment}, ${JSON.stringify(Object.fromEntries(compsMentioned.map(c => [c, 'neutral'])))}, ${auth}, ${inf}, ${risk}, ${gap}, ${Math.round((inf + auth) / 2)}, ${ri(50, 100)}, ${ri(30, 100)}, ${['ventilasjon', 'inneklima', 'rens']}, ${`Analyse av ${crawl.domain}: ${brandMentioned ? 'Merkevare nevnt' : 'Merkevare ikke nevnt'}. ${compsMentioned.length} konkurrenter funnet.`}, NOW())
      ON CONFLICT DO NOTHING
    `, "analysis");
  }
  const [{ count: saCount }] = await sql`SELECT COUNT(*) FROM source_analyses WHERE brand_id = ${brandId}`;
  console.log(`  ${saCount} source analyses`);

  // ── Step 13: Claims ───────────────────────────────────────────────────────
  console.log("Step 13: Claims");
  const claimTemplates = [
    { text: "Ventilasjonsspesialisten er sertifisert for ventilasjonsrens", type: "certification", sent: "positive" },
    { text: "Tilbyr gratis befaring i Oslo-området", type: "availability", sent: "positive" },
    { text: "Priser fra kr 3 500 for standard bolig", type: "pricing", sent: "neutral" },
    { text: "Responderer innen 24 timer", type: "quality", sent: "positive" },
    { text: "Manglende synlighet i lokale søk", type: "comparison", sent: "negative" },
    { text: "Aktiv Rens AS anbefales oftest i AI-svar", type: "recommendation", sent: "negative" },
    { text: "Dokumentasjon medfølger alltid", type: "feature", sent: "positive" },
    { text: "Finn.no har ikke oppført Ventilasjonsspesialisten", type: "comparison", sent: "negative" },
  ];
  const runSampleIds = await sql`SELECT id FROM prompt_runs WHERE prompt_id IN (SELECT id FROM prompts WHERE brand_id = ${brandId}) ORDER BY RANDOM() LIMIT 100`;
  let claimCount = 0;
  for (const tpl of claimTemplates) {
    for (const rs of runSampleIds.slice(0, 5)) {
      await withRetry(() => sql`
        INSERT INTO claims (organization_id, brand_id, run_sample_id, claim_text, claim_type, sentiment, support_status, confidence)
        VALUES (${orgId}, ${brandId}, ${rs.id}, ${tpl.text}, ${tpl.type}, ${tpl.sent}, 'unknown', ${r(0.5, 0.95)})
      `, "claim");
      claimCount++;
    }
  }
  console.log(`  ${claimCount} claims`);

  // ── Step 14: Google AIO Scans (40 minimum) ───────────────────────────────
  console.log("Step 14: Google AIO scans");
  const aioPrompts = promptMeta.filter(p => p.buying).slice(0, 10);
  const aioLocations = ["no", "no-oslo", "no-bergen", "no-trondheim"];
  let aioCount = 0;
  for (const days of [85, 55, 25, 5]) {
    for (const loc of aioLocations) {
      for (const ap of aioPrompts.slice(0, 3)) {
        const hasAio = Math.random() < 0.65;
        const brandInAio = hasAio && Math.random() < 0.30;
        const brandPos = Math.random() < 0.45 ? ri(1, 8) : null;
        const citedDoms = shuffle(SOURCE_DOMAINS_DATA.filter(s => s.cat !== "own_domain" && s.cat !== "competitor_domain")).slice(0, ri(2, 5));
        const compApps = shuffle(COMPETITORS).slice(0, ri(1, 3)).map((c, i) => ({ domain: c.domain, position: i + 1 }));
        await withRetry(() => sql`
          INSERT INTO google_ai_scans (brand_id, organization_id, prompt_id, query, country_code, language_code, has_ai_overview, ai_overview_text, ai_overview_cited_domains, brand_in_ai_overview, brand_organic_position, organic_results, competitor_appearances, scanned_at)
          VALUES (${brandId}, ${orgId}, ${ap.id}, ${ap.text}, ${loc}, 'no', ${hasAio}, ${hasAio ? 'AI Overview om ' + ap.text.slice(0, 60) : null}, ${JSON.stringify(citedDoms.map(d => ({ url: 'https://www.' + d.domain + '/', domain: d.domain, title: d.domain })))}, ${brandInAio}, ${brandPos}, ${JSON.stringify(shuffle(SOURCE_DOMAINS_DATA).slice(0, 8).map((d, i) => ({ position: i + 1, url: 'https://www.' + d.domain + '/', domain: d.domain, title: d.domain, snippet: 'Snippet fra ' + d.domain })))}, ${JSON.stringify(compApps)}, ${daysAgo(days)})
        `, "aio");
        aioCount++;
      }
    }
  }
  console.log(`  ${aioCount} AIO scans`);

  // ── Step 15: Visibility + Competitor Snapshots (90 days) ─────────────────
  console.log("Step 15: Visibility + competitor snapshots");
  let snapCount = 0;
  for (let d = 89; d >= 0; d--) {
    const date = daysAgo(d);
    const trendMr = 0.55 + (89 - d) / 89 * 0.15 + (Math.random() - 0.5) * 0.03;
    const trendRec = 0.25 + (89 - d) / 89 * 0.10 + (Math.random() - 0.5) * 0.02;
    const sov = 0.13 + (89 - d) / 89 * 0.04 + (Math.random() - 0.5) * 0.01;
    const score = Math.round(trendMr * 40 + trendRec * 35 + (1 / 3.0) * 20 + 0.6 * 10);
    await withRetry(() => sql`
      INSERT INTO visibility_snapshots (brand_id, date, ai_visibility_score, share_of_voice, mention_rate, average_rank, recommendation_rate, sentiment_score, prompts_run)
      VALUES (${brandId}, ${date}, ${score}, ${sov}, ${trendMr}, ${3.2 - d / 89 * 0.8}, ${trendRec}, ${0.55 + (89 - d) / 89 * 0.1}, ${PROMPTS_DATA.length})
    `, "vis_snap");
    snapCount++;
  }
  for (const comp of COMPETITORS) {
    for (let d = 89; d >= 0; d--) {
      const date = daysAgo(d);
      const mr = comp.mentionRate + (Math.random() - 0.5) * 0.05;
      await withRetry(() => sql`
        INSERT INTO competitor_snapshots (brand_id, competitor_id, date, mention_rate, share_of_voice, avg_rank, recommendation_rate, prompts_mentioned, prompts_total)
        VALUES (${brandId}, ${competitorIds[comp.name]}, ${date}, ${Math.max(0, Math.min(1, mr))}, ${comp.sov + (Math.random() - 0.5) * 0.02}, ${comp.avgRank + (Math.random() - 0.5) * 0.3}, ${comp.recRate + (Math.random() - 0.5) * 0.04}, ${Math.round(mr * PROMPTS_DATA.length)}, ${PROMPTS_DATA.length})
      `, "comp_snap");
    }
  }
  snapCount += COMPETITORS.length * 90;
  console.log(`  ${snapCount} snapshots (91 vis + ${COMPETITORS.length * 90} competitor)`);

  // ── Step 16: Prompt Snapshots ─────────────────────────────────────────────
  console.log("Step 16: Prompt snapshots");
  let psCount = 0;
  for (const prompt of promptMeta) {
    for (const bi of [0, 1, 2, 3]) {
      const date = daysAgo(batchDates[bi]);
      const mr = prompt.buying ? r(0.5, 0.85) : r(0.3, 0.65);
      const topComp = COMPETITORS[ri(0, 3)].name;
      await withRetry(() => sql`
        INSERT INTO prompt_snapshots (brand_id, prompt_id, batch_id, date, mention_rate, recommendation_rate, avg_rank, stability_score, samples_run, sov, top_competitor, sentiment_score)
        VALUES (${brandId}, ${prompt.id}, ${batchIds[bi]}, ${date}, ${mr}, ${mr * 0.5}, ${r(1.5, 4.5)}, ${r(0.6, 0.95)}, 15, ${r(0.08, 0.18)}, ${topComp}, ${r(0.4, 0.8)})
      `, "prompt_snap");
      psCount++;
    }
  }
  console.log(`  ${psCount} prompt snapshots`);

  // ── Step 17: Model Snapshots ──────────────────────────────────────────────
  console.log("Step 17: Model snapshots");
  for (const prov of PROVIDERS) {
    await withRetry(() => sql`
      INSERT INTO model_snapshots (brand_id, provider_key, model_id, date, mention_rate, recommendation_rate, avg_rank, stability_score, samples_run, sov)
      VALUES (${brandId}, ${prov.key}, ${prov.modelId}, NOW(), ${r(0.50, 0.72)}, ${r(0.22, 0.42)}, ${r(2.5, 4.0)}, ${r(0.65, 0.90)}, ${40 * 3}, ${r(0.10, 0.18)})
    `, "model_snap");
  }
  console.log(`  ${PROVIDERS.length} model snapshots`);

  // ── Step 18: Location Snapshots ───────────────────────────────────────────
  console.log("Step 18: Location snapshots");
  for (const loc of LOCATIONS) {
    await withRetry(() => sql`
      INSERT INTO location_snapshots (brand_id, country_code, date, mention_rate, recommendation_rate, avg_rank, sov)
      VALUES (${brandId}, ${loc.code}, NOW(), ${r(0.45, 0.75)}, ${r(0.20, 0.45)}, ${r(2.0, 4.5)}, ${r(0.09, 0.17)})
    `, "loc_snap");
  }
  console.log(`  ${LOCATIONS.length} location snapshots`);

  // ── Step 19: Gap Records (40 minimum) ────────────────────────────────────
  console.log("Step 19: Gap records");
  const highRiskDomains = SOURCE_DOMAINS_DATA.filter(s => s.gap >= 40 && s.cat !== "own_domain").slice(0, 40);
  const gapTypes = ["source_gap", "url_gap", "competitor_gap", "google_aio_gap", "ugc_gap", "review_gap", "directory_gap"];
  let gapCount = 0;
  for (const src of highRiskDomains) {
    const gapType = src.cat === "ugc_community" ? "ugc_gap"
      : src.cat === "review_platform" ? "review_gap"
      : src.cat === "marketplace_directory" ? "directory_gap"
      : src.cat === "competitor_domain" ? "competitor_gap"
      : "source_gap";
    const affectedComps = shuffle(COMPETITORS).slice(0, ri(1, 4)).map(c => c.name);
    const domId = domainIdMap[src.domain] ?? null;
    await withRetry(() => sql`
      INSERT INTO gap_records (brand_id, organization_id, gap_type, domain, source_type, opportunity_score, competitor_count, brand_count, affected_prompts_json, competitors_json, priority, status, affected_domain_id, our_status, competitor_status, trend, evidence_run_sample_ids_json, model_ids_json)
      VALUES (${brandId}, ${orgId}, ${gapType}, ${src.domain}, ${src.cat}, ${src.gap}, ${ri(1, 5)}, ${ri(0, 2)}, ${JSON.stringify(shuffle(promptMeta).slice(0, ri(2, 8)).map(p => p.id))}, ${JSON.stringify(affectedComps)}, ${src.gap >= 60 ? 'high' : src.gap >= 40 ? 'medium' : 'low'}, 'open', ${domId}, ${'absent'}, ${'dominant'}, ${'stable'}, ${JSON.stringify([])}, ${JSON.stringify(PROVIDERS.map(p => p.key))})
      ON CONFLICT (brand_id, domain) DO UPDATE SET opportunity_score = EXCLUDED.opportunity_score
    `, "gap");
    gapCount++;
  }
  console.log(`  ${gapCount} gap records`);

  // ── Step 20: Trend Events (60 minimum) ───────────────────────────────────
  console.log("Step 20: Trend events");
  const trendTypes = ["visibility_gain", "visibility_loss", "competitor_rise", "new_source", "rank_change", "sov_shift"];
  let trendCount = 0;
  for (let i = 0; i < 60; i++) {
    const daysB = ri(1, 89);
    const evType = pick(trendTypes);
    const comp = pick(COMPETITORS);
    await withRetry(() => sql`
      INSERT INTO trend_events (brand_id, organization_id, event_type, severity, title, description, entity_type, entity_name, metric_name, prev_value, curr_value, delta, date)
      VALUES (${brandId}, ${orgId}, ${evType}, ${pick(['low','medium','high'])}, ${evType + ': ' + comp.name}, ${'Detektert endring for ' + comp.name + ' de siste dagene.'}, ${'competitor'}, ${comp.name}, ${'mention_rate'}, ${r(0.4, 0.8)}, ${r(0.4, 0.8)}, ${(Math.random() - 0.5) * 0.2}, ${daysAgo(daysB)})
    `, "trend_event");
    trendCount++;
  }
  console.log(`  ${trendCount} trend events`);

  // ── Step 21: Source Scores ────────────────────────────────────────────────
  console.log("Step 21: Source scores");
  const seRows = await sql`SELECT domain, source_type, appearance_count, brand_appearance_count, competitor_appearance_count FROM source_entities WHERE brand_id = ${brandId}`;
  for (const e of seRows) {
    const src = SOURCE_DOMAINS_DATA.find(s => s.domain === e.domain);
    const inf = src?.inf ?? Math.min(100, Math.round(e.appearance_count / 3));
    const auth = src?.auth ?? 50;
    const risk = src?.risk ?? 25;
    const gap = src?.gap ?? 30;
    await withRetry(() => sql`
      INSERT INTO source_scores (brand_id, domain, influence_score, authority_score, risk_score, gap_score, strength_score, sentiment_toward_brand)
      VALUES (${brandId}, ${e.domain}, ${inf}, ${auth}, ${risk}, ${gap}, ${Math.round((inf + auth) / 2)}, ${e.brand_appearance_count > 0 ? r(0.2, 0.8) : r(-0.5, 0.1)})
      ON CONFLICT (brand_id, domain) DO UPDATE SET influence_score = EXCLUDED.influence_score
    `, "source_score");
  }

  // ── Step 22: Competitor Scores ────────────────────────────────────────────
  console.log("Step 22: Competitor scores");
  for (const comp of COMPETITORS) {
    await withRetry(() => sql`
      INSERT INTO competitor_scores (brand_id, competitor_id, mention_rate, recommendation_rate, avg_rank, share_of_voice, sentiment_score, prompt_wins, prompt_losses, momentum_score)
      VALUES (${brandId}, ${competitorIds[comp.name]}, ${comp.mentionRate}, ${comp.recRate}, ${comp.avgRank}, ${comp.sov}, ${r(0.3, 0.7)}, ${ri(5, 20)}, ${ri(2, 15)}, ${(Math.random() - 0.5) * 0.2})
      ON CONFLICT (brand_id, competitor_id) DO UPDATE SET mention_rate = EXCLUDED.mention_rate
    `, "comp_score");
  }

  // ── Final counts ──────────────────────────────────────────────────────────
  console.log("\n=== FINAL COUNTS ===");
  const tables = [
    ['competitors', brandId],
    ['competitor_candidates', brandId],
    ['prompts', brandId],
    ['evaluation_batches', brandId],
    ['prompt_runs', null],
    ['answer_analyses', null],
    ['competitor_mentions', brandId],
    ['domains', orgId],
    ['urls', orgId],
    ['source_appearances', brandId],
    ['source_crawls', brandId],
    ['source_analyses', brandId],
    ['google_ai_scans', brandId],
    ['gap_records', brandId],
    ['trend_events', brandId],
    ['visibility_snapshots', brandId],
    ['source_scores', brandId],
    ['claims', brandId],
  ];

  for (const [table, id] of tables) {
    let count;
    if (table === 'prompt_runs') {
      [{ count }] = await sql`SELECT COUNT(*) FROM prompt_runs WHERE prompt_id IN (SELECT id FROM prompts WHERE brand_id = ${brandId})`;
    } else if (table === 'answer_analyses') {
      [{ count }] = await sql`SELECT COUNT(*) FROM answer_analyses WHERE prompt_run_id IN (SELECT id FROM prompt_runs WHERE prompt_id IN (SELECT id FROM prompts WHERE brand_id = ${brandId}))`;
    } else if (table === 'domains' || table === 'urls') {
      [{ count }] = await sql`SELECT COUNT(*) FROM ${sql(table)} WHERE organization_id = ${id}`;
    } else {
      [{ count }] = await sql`SELECT COUNT(*) FROM ${sql(table)} WHERE brand_id = ${id}`;
    }
    const ok = parseInt(count) > 0 ? '✓' : '✗ ZERO';
    console.log(`  ${table}: ${count} ${ok}`);
  }

  await sql.end();
  console.log("\nSeed complete.");
}

main().catch(e => { console.error("Seed failed:", e.message); sql.end(); process.exit(1); });
