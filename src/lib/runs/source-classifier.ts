export type SourceType =
  | "own_domain"
  | "competitor_domain"
  | "review_site"
  | "marketplace_directory"
  | "ugc_community"
  | "social_media"
  | "news_media"
  | "blog_publication"
  | "documentation"
  | "app_marketplace"
  | "reference_wiki"
  | "government_official"
  | "academic_research"
  | "unknown";

const REVIEW_SITES = new Set([
  // Global
  "g2.com", "capterra.com", "trustpilot.com", "getapp.com", "softwareadvice.com",
  "trustradius.com", "peerspot.com", "gartner.com", "forrester.com", "reviews.io",
  "sitejabber.com", "clutch.co", "bark.com", "techradar.com", "pcmag.com",
  "cnet.com", "tomsguide.com", "zdnet.com", "financesonline.com",
  // Norwegian
  "trustpilot.no", "bestebutikk.no", "prisjakt.no", "prisguide.no",
]);

const MARKETPLACES = new Set([
  // Global
  "producthunt.com", "appsumo.com", "slashdot.org", "sourceforge.net",
  "alternativeto.net", "softonic.com", "betalist.com", "saasworthy.com",
  "serchen.com", "apps.shopify.com", "marketplace.atlassian.com",
  "workspace.google.com", "appsource.microsoft.com", "zapier.com",
  // Norwegian directories
  "finn.no", "1881.no", "gulesider.no", "mittanbud.no", "bygg.no",
  "proff.no", "merinfo.no", "bedriftssok.no", "gratis.no",
]);

const UGC_COMMUNITIES = new Set([
  "reddit.com", "quora.com", "stackoverflow.com", "stackexchange.com",
  "ycombinator.com", "news.ycombinator.com", "indiehackers.com",
  "dev.to", "medium.com", "hashnode.com", "hackernoon.com", "substack.com",
  // Norwegian UGC
  "diskusjon.no", "byggebolig.no", "elektriker.no", "klikk.no",
]);

const SOCIAL_MEDIA = new Set([
  "linkedin.com", "twitter.com", "x.com", "facebook.com", "instagram.com",
  "tiktok.com", "youtube.com", "pinterest.com", "snapchat.com",
]);

const REFERENCE_WIKI = new Set([
  "wikipedia.org", "no.wikipedia.org", "wikihow.com", "wikidata.org",
  "britannica.com", "investopedia.com", "techopedia.com", "snl.no",
]);

const DOCUMENTATION_PATTERNS = [
  /^docs\./,
  /^developer\./,
  /^developers\./,
  /^api\./,
  /^support\./,
  /^help\./,
  /\/docs\//,
  /\/documentation\//,
  /\/api-reference\//,
  /readthedocs\.io$/,
  /gitbook\.io$/,
  /readme\.io$/,
];

const NEWS_MEDIA_PATTERNS = [
  // Global tech/business
  /techcrunch\.com$/, /venturebeat\.com$/, /wired\.com$/, /theverge\.com$/,
  /forbes\.com$/, /businessinsider\.com$/, /wsj\.com$/, /nytimes\.com$/,
  /bloomberg\.com$/, /reuters\.com$/, /ft\.com$/, /economist\.com$/,
  /sifted\.eu$/, /eu-startups\.com$/,
  // Norwegian news
  /vg\.no$/, /aftenposten\.no$/, /nrk\.no$/, /dagbladet\.no$/, /tv2\.no$/,
  /e24\.no$/, /dn\.no$/, /finansavisen\.no$/, /shifter\.no$/,
  /hegnar\.no$/, /kapital\.no$/, /teknisk\.no$/, /bygg\.no$/,
  /nettavisen\.no$/, /adressa\.no$/, /bt\.no$/, /faedrelandsvennen\.no$/,
  /ba\.no$/, /aftenbladet\.no$/, /tu\.no$/, /digi\.no$/,
];

const GOVERNMENT_PATTERNS = [
  /\.gov$/, /\.gov\./, /\.gouv\./, /\.gob\./, /\.govt\./, /\.gc\.ca$/,
  /\.mil$/, /\.edu$/,
  // Norwegian government
  /altinn\.no$/, /brreg\.no$/, /nav\.no$/, /skatteetaten\.no$/,
  /arbeidstilsynet\.no$/, /statsbygg\.no$/, /regjeringen\.no$/,
  /lovdata\.no$/, /dsb\.no$/, /nve\.no$/,
];

const APP_MARKETPLACE_PATTERNS = [
  /apps\.shopify\.com/, /marketplace\.atlassian/, /appsource\.microsoft/,
  /workspace\.google\.com\/marketplace/, /chrome\.google\.com\/webstore/,
];

function normalizeDomain(d: string): string {
  return d.toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];
}

export function classifyDomain(
  domain: string,
  ownDomain?: string,
  competitorDomains?: string[]
): SourceType {
  const d = normalizeDomain(domain);

  if (ownDomain) {
    const own = normalizeDomain(ownDomain);
    if (d === own || d.endsWith("." + own)) return "own_domain";
  }

  if (competitorDomains?.length) {
    for (const cd of competitorDomains) {
      const c = normalizeDomain(cd);
      if (c && (d === c || d.endsWith("." + c))) return "competitor_domain";
    }
  }

  if (REVIEW_SITES.has(d)) return "review_site";
  if (MARKETPLACES.has(d)) return "marketplace_directory";
  if (UGC_COMMUNITIES.has(d)) return "ugc_community";
  if (SOCIAL_MEDIA.has(d)) return "social_media";
  if (REFERENCE_WIKI.has(d)) return "reference_wiki";

  if (NEWS_MEDIA_PATTERNS.some((re) => re.test(d))) return "news_media";
  if (GOVERNMENT_PATTERNS.some((re) => re.test(d))) return "government_official";
  if (APP_MARKETPLACE_PATTERNS.some((re) => re.test(d))) return "app_marketplace";
  if (DOCUMENTATION_PATTERNS.some((re) => re.test(d))) return "documentation";

  return "unknown";
}

export function classifyUrl(
  url: string,
  ownDomain?: string,
  competitorDomains?: string[]
): SourceType {
  try {
    const d = new URL(url).hostname.replace("www.", "");
    if (DOCUMENTATION_PATTERNS.some((re) => re.test(url))) return "documentation";
    if (APP_MARKETPLACE_PATTERNS.some((re) => re.test(url))) return "app_marketplace";
    return classifyDomain(d, ownDomain, competitorDomains);
  } catch {
    return classifyDomain(url, ownDomain, competitorDomains);
  }
}

export function extractDomain(url: string): string {
  try { return new URL(url).hostname.replace("www.", ""); } catch { return url; }
}
