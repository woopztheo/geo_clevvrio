import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { googleAiScans, prompts, brands, competitors } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { getSearchAIProvider } from "@/lib/providers/search-ai";
import { SUPPORTED_LOCATIONS } from "@/lib/providers/geo-execution";
import { eq, desc, and } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

// GET — return recent scan results + summary stats
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const scans = await db.select().from(googleAiScans)
      .where(eq(googleAiScans.brandId, brandId))
      .orderBy(desc(googleAiScans.scannedAt))
      .limit(200);

    // Aggregate stats
    const total = scans.length;
    const withAio = scans.filter((s) => s.hasAiOverview).length;
    const brandInAio = scans.filter((s) => s.brandInAiOverview).length;
    const brandInOrganic = scans.filter((s) => s.brandOrganicPosition != null).length;
    const avgOrganicPos =
      total > 0
        ? scans.reduce((sum, s) => sum + (s.brandOrganicPosition ?? 0), 0) /
          Math.max(1, brandInOrganic)
        : null;

    // By country
    const byCountry: Record<string, { scans: number; aioRate: number; brandAioRate: number }> = {};
    for (const s of scans) {
      if (!byCountry[s.countryCode]) byCountry[s.countryCode] = { scans: 0, aioRate: 0, brandAioRate: 0 };
      byCountry[s.countryCode].scans++;
      if (s.hasAiOverview) byCountry[s.countryCode].aioRate++;
      if (s.brandInAiOverview) byCountry[s.countryCode].brandAioRate++;
    }
    for (const c of Object.keys(byCountry)) {
      const b = byCountry[c];
      b.aioRate = b.scans > 0 ? b.aioRate / b.scans : 0;
      b.brandAioRate = b.scans > 0 ? b.brandAioRate / b.scans : 0;
    }

    // Top cited domains across all AI overviews
    const domainCounts: Record<string, number> = {};
    for (const s of scans) {
      for (const src of s.aiOverviewCitedDomains ?? []) {
        domainCounts[src.domain] = (domainCounts[src.domain] ?? 0) + 1;
      }
    }
    const topDomains = Object.entries(domainCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([domain, count]) => ({ domain, count }));

    return NextResponse.json({
      data: scans.slice(0, 50),
      stats: {
        total,
        aioRate: total > 0 ? withAio / total : 0,
        brandAioRate: total > 0 ? brandInAio / total : 0,
        brandOrganicRate: total > 0 ? brandInOrganic / total : 0,
        avgOrganicPosition: avgOrganicPos,
      },
      byCountry,
      topDomains,
    });
  } catch (err) {
    if (err instanceof AuthError)
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}

// POST — trigger a scan (SSE stream)
export async function POST(_req: NextRequest, { params }: RouteContext) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`)); } catch { /* disconnected */ }
      };

      try {
        const { org, brandId } = await params;
        const { brand } = await requireBrandAccess(org, brandId, "member");

        // Which countries to scan — default to brand's primary market + US
        const countries = _req.nextUrl?.searchParams.get("countries")?.split(",") ?? ["us", "no"];
        const locations = countries
          .map((c) => SUPPORTED_LOCATIONS.find((l) => l.country === c.toUpperCase()))
          .filter(Boolean) as typeof SUPPORTED_LOCATIONS;

        const activePrompts = await db.query.prompts.findMany({
          where: and(eq(prompts.brandId, brandId), eq(prompts.active, true)),
          orderBy: (t, { asc }) => [asc(t.priority)],
          limit: 20, // cap at 20 prompts per scan to control Brightdata usage
        });

        if (activePrompts.length === 0) {
          send({ type: "error", message: "No active prompts — add prompts first" });
          controller.close();
          return;
        }

        // Get brand domain + competitor domains for mention detection
        const ownDomain = (() => {
          try { return new URL(brand.websiteUrl).hostname.replace(/^www\./, ""); } catch { return ""; }
        })();
        const brandCompetitors = await db.query.competitors.findMany({
          where: eq(competitors.brandId, brandId),
        });
        const competitorDomains = brandCompetitors
          .map((c) => { try { return new URL(c.websiteUrl ?? "").hostname.replace(/^www\./, ""); } catch { return null; } })
          .filter((d): d is string => !!d && d.length > 0);

        const provider = getSearchAIProvider();
        const total = activePrompts.length * locations.length;
        let done = 0;

        send({ type: "start", total, prompts: activePrompts.length, countries: locations.length, provider: provider.name });

        for (const location of locations) {
          for (const prompt of activePrompts) {
            try {
              const result = await provider.search({
                query: prompt.text,
                countryCode: location.country.toLowerCase(),
                language: location.language,
              });

              // Detect brand in AI overview text
              const brandInAio =
                result.aiOverviewPresent &&
                !!ownDomain &&
                (result.aiOverviewText?.toLowerCase().includes(ownDomain.split(".")[0]) ??
                  result.aiOverviewSources.some((s) => s.domain === ownDomain));

              // Detect brand organic position
              const brandResult = ownDomain
                ? result.organicResults.find(
                    (r) => r.domain === ownDomain || r.domain.endsWith("." + ownDomain),
                  )
                : undefined;

              // Competitor appearances in organic
              const competitorAppearances = result.organicResults
                .filter((r) =>
                  competitorDomains.some(
                    (cd) => r.domain === cd || r.domain.endsWith("." + cd),
                  ),
                )
                .map((r) => ({ domain: r.domain, position: r.position }));

              await db.insert(googleAiScans).values({
                brandId,
                organizationId: brand.organizationId,
                promptId: prompt.id,
                query: prompt.text,
                countryCode: location.country.toLowerCase(),
                languageCode: location.language,
                hasAiOverview: result.aiOverviewPresent,
                aiOverviewText: result.aiOverviewText,
                aiOverviewCitedDomains: result.aiOverviewSources,
                brandInAiOverview: brandInAio,
                brandOrganicPosition: brandResult?.position ?? null,
                organicResults: result.organicResults,
                competitorAppearances,
                scannedAt: result.executedAt,
              });

              done++;
              send({
                type: "progress",
                done,
                total,
                country: location.country,
                countryName: location.countryName,
                query: prompt.text.slice(0, 60),
                hasAiOverview: result.aiOverviewPresent,
                brandInAiOverview: brandInAio,
                brandOrganicPosition: brandResult?.position ?? null,
              });
            } catch (e) {
              done++;
              send({ type: "progress_error", done, total, country: location.country, query: prompt.text.slice(0, 60), error: (e as Error).message });
            }
          }
        }

        send({ type: "done", total, done });
      } catch (err) {
        const msg = err instanceof AuthError ? err.message : (err as Error).message ?? "Internal error";
        send({ type: "error", message: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
