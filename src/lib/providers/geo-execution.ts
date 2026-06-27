/**
 * GeoExecutionProvider abstraction.
 *
 * In production, swap MockGeoProvider for a real proxy/SERP API that supports
 * geographic request routing (e.g. Bright Data, Oxylabs, ZenRows, SerpApi with
 * gl/hl params). The interface stays the same — only the adapter changes.
 *
 * To connect a real provider:
 *   1. Implement GeoExecutionProvider
 *   2. Set NEXT_PUBLIC_GEO_PROVIDER=<provider-name> in .env.local
 *   3. Add the provider's credentials to .env.local
 *   4. Export it from getGeoProvider() below
 */

export interface GeoLocation {
  country: string;        // ISO 3166-1 alpha-2, e.g. "NO"
  countryName: string;
  region?: string;
  city?: string;
  locale: string;         // BCP 47, e.g. "nb-NO"
  language: string;       // ISO 639-1, e.g. "no"
  searchMarket?: string;  // e.g. "countryNO" for Bing, "gl=no&hl=no" for Google
  timezone?: string;
}

export interface GeoExecutionResult {
  location: GeoLocation;
  providerName: string;
  proxyRegion?: string;
  executedAt: Date;
}

export interface GeoExecutionProvider {
  readonly name: string;
  listLocations(): Promise<GeoLocation[]>;
  executePrompt(opts: {
    prompt: string;
    location: GeoLocation;
    model: string;
    apiKey: string;
  }): Promise<{ text: string | null; latencyMs: number; executionMeta: GeoExecutionResult }>;
}

// ─── Supported locations (country-level) ─────────────────────────────────────

export const SUPPORTED_LOCATIONS: GeoLocation[] = [
  { country: "NO", countryName: "Norway", locale: "nb-NO", language: "no", timezone: "Europe/Oslo", searchMarket: "gl=no&hl=no" },
  { country: "US", countryName: "United States", locale: "en-US", language: "en", timezone: "America/New_York", searchMarket: "gl=us&hl=en" },
  { country: "GB", countryName: "United Kingdom", locale: "en-GB", language: "en", timezone: "Europe/London", searchMarket: "gl=gb&hl=en" },
  { country: "DE", countryName: "Germany", locale: "de-DE", language: "de", timezone: "Europe/Berlin", searchMarket: "gl=de&hl=de" },
  { country: "SE", countryName: "Sweden", locale: "sv-SE", language: "sv", timezone: "Europe/Stockholm", searchMarket: "gl=se&hl=sv" },
  { country: "DK", countryName: "Denmark", locale: "da-DK", language: "da", timezone: "Europe/Copenhagen", searchMarket: "gl=dk&hl=da" },
  { country: "FI", countryName: "Finland", locale: "fi-FI", language: "fi", timezone: "Europe/Helsinki", searchMarket: "gl=fi&hl=fi" },
  { country: "NL", countryName: "Netherlands", locale: "nl-NL", language: "nl", timezone: "Europe/Amsterdam", searchMarket: "gl=nl&hl=nl" },
  { country: "FR", countryName: "France", locale: "fr-FR", language: "fr", timezone: "Europe/Paris", searchMarket: "gl=fr&hl=fr" },
  { country: "AU", countryName: "Australia", locale: "en-AU", language: "en", timezone: "Australia/Sydney", searchMarket: "gl=au&hl=en" },
  { country: "CA", countryName: "Canada", locale: "en-CA", language: "en", timezone: "America/Toronto", searchMarket: "gl=ca&hl=en" },
  { country: "SG", countryName: "Singapore", locale: "en-SG", language: "en", timezone: "Asia/Singapore", searchMarket: "gl=sg&hl=en" },
];

export function getLocationByCode(code: string): GeoLocation | undefined {
  return SUPPORTED_LOCATIONS.find((l) => l.country === code.toUpperCase());
}

// ─── Mock provider (safe local dev, no real geo routing) ─────────────────────

export class MockGeoProvider implements GeoExecutionProvider {
  readonly name = "mock";

  async listLocations(): Promise<GeoLocation[]> {
    return SUPPORTED_LOCATIONS;
  }

  async executePrompt(opts: {
    prompt: string;
    location: GeoLocation;
    model: string;
    apiKey: string;
  }): Promise<{ text: string | null; latencyMs: number; executionMeta: GeoExecutionResult }> {
    const t0 = Date.now();
    // Mock: call OpenRouter without geo routing — just tag the location in metadata
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${opts.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
          "X-Title": "clevvr.io",
        },
        body: JSON.stringify({
          model: opts.model,
          max_tokens: 1024,
          temperature: 0.7,
          messages: [
            {
              role: "system",
              content: `Answer as if responding to a user located in ${opts.location.countryName}. Use ${opts.location.language === "en" ? "English" : opts.location.language} if appropriate.`,
            },
            { role: "user", content: opts.prompt },
          ],
        }),
      });
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content ?? null;
      return {
        text,
        latencyMs: Date.now() - t0,
        executionMeta: { location: opts.location, providerName: "mock", executedAt: new Date() },
      };
    } catch {
      return {
        text: null,
        latencyMs: Date.now() - t0,
        executionMeta: { location: opts.location, providerName: "mock", executedAt: new Date() },
      };
    }
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export function getGeoProvider(): GeoExecutionProvider {
  // Future: check NEXT_PUBLIC_GEO_PROVIDER env var and return the matching adapter
  // For now: always mock
  return new MockGeoProvider();
}
