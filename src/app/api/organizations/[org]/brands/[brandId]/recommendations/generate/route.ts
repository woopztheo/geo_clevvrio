import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recommendations, promptRuns, prompts, answerAnalyses } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, inArray } from "drizzle-orm";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

const RECOMMENDATION_TEMPLATES = [
  {
    type: "comparison_page" as const,
    title: "Create comparison pages against top competitors",
    description:
      "AI tools frequently reference comparison content when answering buyer-intent prompts. Creating structured 'X vs Y' pages increases the chance AI cites your site directly.",
    priority: "high" as const,
    impact: "High — comparison intent drives ~30% of buyer-decision prompts",
  },
  {
    type: "faq_schema" as const,
    title: "Add FAQ schema markup to key pages",
    description:
      "Structured FAQ schema helps AI models extract and attribute information directly from your site, improving citation likelihood.",
    priority: "medium" as const,
    impact: "Medium — improves crawlability and citation accuracy",
  },
  {
    type: "pricing_clarity" as const,
    title: "Add clearer pricing information to your website",
    description:
      "AI models often extract pricing claims from third-party sources when brand pages lack clear pricing. Adding transparent pricing to your site reduces inaccurate price references.",
    priority: "high" as const,
    impact: "High — pricing mentions appear in 40%+ of commercial-intent answers",
  },
  {
    type: "review_presence" as const,
    title: "Improve presence on major review platforms",
    description:
      "G2, Capterra, and Trustpilot are frequently cited by AI tools. Increasing your review volume and recency on these platforms directly improves AI citation frequency.",
    priority: "high" as const,
    impact: "High — review sites are top-3 cited sources in most B2B categories",
  },
  {
    type: "use_case_page" as const,
    title: "Publish specific use-case landing pages",
    description:
      "AI tools match answers to specific use-case prompts. Pages targeting 'best X for Y' patterns directly match how buyers prompt AI tools.",
    priority: "medium" as const,
    impact: "Medium-High — use-case pages drive long-tail prompt coverage",
  },
  {
    type: "integration_page" as const,
    title: "Add integration-specific pages",
    description:
      "Integration prompts are common in AI searches. Dedicated pages for each major integration (Salesforce, HubSpot, Shopify, etc.) increase match probability.",
    priority: "medium" as const,
    impact: "Medium — integration prompts have high buyer-intent signal",
  },
];

export async function POST(_req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId, "member");

    // Get brand prompts
    const brandPrompts = await db.query.prompts.findMany({
      where: eq(prompts.brandId, brandId),
    });
    const promptIds = brandPrompts.map((p) => p.id);

    // Pull recent completed runs for this brand's prompts
    let missedCount = 0;
    if (promptIds.length > 0) {
      const recentRuns = await db.query.promptRuns.findMany({
        where: and(
          eq(promptRuns.status, "completed"),
          inArray(promptRuns.promptId, promptIds)
        ),
        with: { analysis: true },
        limit: 50,
      });

      missedCount = recentRuns.filter(
        (r) => r.analysis && !r.analysis.brandMentioned
      ).length;
    }

    // Insert non-duplicate recommendations
    const toInsert = RECOMMENDATION_TEMPLATES.map((t) => ({
      brandId,
      title: t.title,
      description: t.description,
      recommendationType: t.type,
      priority: t.priority,
      expectedImpact: t.impact,
      evidenceJson: missedCount > 0
        ? [`${missedCount} prompts where brand was not mentioned in recent runs`]
        : [] as string[],
      status: "pending" as const,
    }));

    for (const rec of toInsert) {
      const existing = await db.query.recommendations.findFirst({
        where: and(
          eq(recommendations.brandId, brandId),
          eq(recommendations.recommendationType, rec.recommendationType),
          eq(recommendations.status, "pending")
        ),
      });
      if (!existing) {
        await db.insert(recommendations).values(rec);
      }
    }

    const all = await db.query.recommendations.findMany({
      where: eq(recommendations.brandId, brandId),
    });

    return NextResponse.json({ data: all, generated: toInsert.length }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    console.error("[POST recommendations/generate]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
