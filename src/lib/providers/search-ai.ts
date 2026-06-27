export interface OrganicResult {
  position: number;
  url: string;
  domain: string;
  title: string;
  snippet: string;
}

export interface SearchAIResult {
  query: string;
  location: { country: string; language: string };
  providerName: string;
  executedAt: Date;
  aiOverviewPresent: boolean;
  aiOverviewText: string | null;
  aiOverviewSources: { url: string; domain: string; title?: string }[];
  organicResults: OrganicResult[];
  peopleAlsoAsk: string[];
  relatedSearches: string[];
}

export interface SearchAIProvider {
  readonly name: string;
  search(opts: {
    query: string;
    countryCode: string;
    language: string;
  }): Promise<SearchAIResult>;
}

// ─── HTML parser for Google SERP ─────────────────────────────────────────────

function extractDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function parseGoogleSerp(html: string): Omit<SearchAIResult, "query" | "location" | "providerName" | "executedAt"> {
  // ─── AI Overview detection ──────────────────────────────────────────────────
  // Google renders "AI Overview" heading as class="Fzsovc"
  // Content loads async via JS; we detect presence and attempt text extraction
  const hasAioHeading = html.includes('class="Fzsovc"');
  const isUnavailable =
    html.includes("An AI Overview is not available") ||
    html.includes("Can’t generate an AI overview right now");

  let aiOverviewPresent = hasAioHeading && !isUnavailable;
  let aiOverviewText: string | null = null;
  const aiOverviewSources: { url: string; domain: string; title?: string }[] = [];

  if (aiOverviewPresent) {
    // Try to extract text from the nk9vdc container (the AI Overview body)
    const nkIdx = html.indexOf('class="nk9vdc');
    if (nkIdx > 0) {
      const chunk = html.slice(nkIdx, nkIdx + 8000);
      // Remove script/style blocks first
      const clean = chunk
        .replace(/<(script|style)[^>]*>[\s\S]*?<\/(script|style)>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      // Only keep if it has meaningful content (not just error messages)
      if (
        clean.length > 80 &&
        !clean.includes("AI Overview is not available") &&
        !clean.includes("Can’t generate")
      ) {
        aiOverviewText = clean.slice(0, 3000);
      } else {
        // Content isn't rendered (JS-async) — flag presence but no text
        aiOverviewPresent = true;
        aiOverviewText = null;
      }
    }

    // Extract citation links from AI Overview section
    const aioSection = html.slice(
      html.indexOf('class="Fzsovc"'),
      html.indexOf('class="Fzsovc"') + 12000,
    );
    const citationUrls = [...aioSection.matchAll(/href="(https?:\/\/[^"]+)"/g)];
    const seen = new Set<string>();
    for (const [, url] of citationUrls) {
      if (url.includes("google.com")) continue;
      const domain = extractDomain(url);
      if (!seen.has(domain)) {
        seen.add(domain);
        aiOverviewSources.push({ url, domain });
      }
      if (aiOverviewSources.length >= 6) break;
    }
  }

  // ─── Organic results ────────────────────────────────────────────────────────
  const organicResults: OrganicResult[] = [];
  // Google wraps each result in a link that contains an h3 heading
  // Pattern: <a href="https://..."><h3>Title</h3></a>
  const resultRegex = /<a[^>]+href="(https?:\/\/(?!(?:www\.)?google\.)[^"]+)"[^>]*>(?:(?!<\/a>).)*?<h3[^>]*>([\s\S]*?)<\/h3>/g;
  let m: RegExpExecArray | null;
  let pos = 0;

  // Also collect snippets — look for spans near each result URL
  while ((m = resultRegex.exec(html)) !== null && pos < 12) {
    const url = m[1].split("&amp;")[0];
    const title = stripTags(m[2]);
    if (!title || title.length < 3) continue;
    const domain = extractDomain(url);
    if (!domain || domain === "google.com") continue;
    pos++;
    // Snippet: look for data-tts-text or nearby span in the next 800 chars
    const vicinity = html.slice(m.index, m.index + 800);
    const snippetMatch = vicinity.match(/data-tts-text="([^"]{20,300})"/);
    const snippet = snippetMatch ? snippetMatch[1] : "";
    organicResults.push({ position: pos, url, domain, title, snippet });
  }

  // ─── People Also Ask ────────────────────────────────────────────────────────
  const peopleAlsoAsk: string[] = [];
  const paaMatches = html.matchAll(/data-q="([^"]{10,200})"/g);
  for (const paa of paaMatches) {
    if (peopleAlsoAsk.length >= 6) break;
    peopleAlsoAsk.push(paa[1]);
  }

  // ─── Related searches ───────────────────────────────────────────────────────
  const relatedSearches: string[] = [];
  const relatedSection = html.slice(html.lastIndexOf("Related searches"), html.length);
  const relatedMatches = relatedSection.matchAll(/aria-label="([^"]{10,120})"/g);
  for (const r of relatedMatches) {
    if (relatedSearches.length >= 6) break;
    relatedSearches.push(r[1]);
  }

  return {
    aiOverviewPresent,
    aiOverviewText,
    aiOverviewSources,
    organicResults,
    peopleAlsoAsk,
    relatedSearches,
  };
}

// ─── Brightdata SERP provider ─────────────────────────────────────────────────

export class BrightdataSearchProvider implements SearchAIProvider {
  readonly name = "brightdata";
  private readonly apiKey: string;
  private readonly zone: string;

  constructor(apiKey: string, zone = "serp_api1") {
    this.apiKey = apiKey;
    this.zone = zone;
  }

  async search(opts: {
    query: string;
    countryCode: string;
    language: string;
  }): Promise<SearchAIResult> {
    const gl = opts.countryCode.toLowerCase();
    const hl = opts.language.toLowerCase();
    const googleUrl =
      `https://www.google.com/search?q=${encodeURIComponent(opts.query)}&gl=${gl}&hl=${hl}&num=10`;

    const res = await fetch("https://api.brightdata.com/request", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        zone: this.zone,
        url: googleUrl,
        format: "raw",
        data_format: "html",
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      throw new Error(`Brightdata SERP error: ${res.status}`);
    }

    const html = await res.text();
    const parsed = parseGoogleSerp(html);

    return {
      query: opts.query,
      location: { country: opts.countryCode, language: opts.language },
      providerName: "brightdata",
      executedAt: new Date(),
      ...parsed,
    };
  }
}

// ─── Mock provider (dev / no key) ────────────────────────────────────────────

export class MockSearchAIProvider implements SearchAIProvider {
  readonly name = "mock";

  async search(opts: { query: string; countryCode: string; language: string }): Promise<SearchAIResult> {
    const hasAio = Math.random() > 0.4;
    return {
      query: opts.query,
      location: { country: opts.countryCode, language: opts.language },
      providerName: "mock",
      executedAt: new Date(),
      aiOverviewPresent: hasAio,
      aiOverviewText: hasAio ? `[Mock] AI overview for "${opts.query}". In production this shows real Google AI Summary text.` : null,
      aiOverviewSources: hasAio
        ? [{ url: "https://g2.com/categories/crm", domain: "g2.com", title: "Best CRM Software 2025" }]
        : [],
      organicResults: [
        { position: 1, url: "https://g2.com/categories/crm", domain: "g2.com", title: "Best CRM Software", snippet: "Compare top CRM platforms..." },
        { position: 2, url: "https://capterra.com/crm-software/", domain: "capterra.com", title: "CRM Software Reviews", snippet: "Find and compare the best CRM..." },
      ],
      peopleAlsoAsk: [`What is the best ${opts.query}?`],
      relatedSearches: [`${opts.query} pricing`, `${opts.query} alternatives`],
    };
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export function getSearchAIProvider(): SearchAIProvider {
  if (process.env.BRIGHTDATA_API_KEY) {
    return new BrightdataSearchProvider(
      process.env.BRIGHTDATA_API_KEY,
      process.env.BRIGHTDATA_ZONE ?? "serp_api1",
    );
  }
  return new MockSearchAIProvider();
}
