import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { prompts, promptRuns, aiProviders, answerAnalyses, brands, evaluationBatches } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, desc, inArray } from "drizzle-orm";
import { getProvider } from "@/lib/ai/providers";
import { analyzeAnswerWithLLM } from "@/lib/ai/analysis";

const runPromptSchema = z.object({
  promptId: z.string().uuid(),
  providerKey: z.string().default("mock"),
});

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(req: NextRequest, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const url = new URL(req.url);
    const batchId = url.searchParams.get("batchId");

    // Get all prompt IDs belonging to this brand
    const brandPromptIds = await db
      .select({ id: prompts.id })
      .from(prompts)
      .where(eq(prompts.brandId, brandId));

    const pIds = brandPromptIds.map((p) => p.id);

    if (pIds.length === 0) {
      return NextResponse.json({ data: [], summary: null });
    }

    const whereClause = batchId
      ? and(inArray(promptRuns.promptId, pIds), eq(promptRuns.batchId, batchId))
      : inArray(promptRuns.promptId, pIds);

    const runs = await db
      .select({
        run: promptRuns,
        analysis: answerAnalyses,
        promptText: prompts.text,
        promptLanguage: prompts.languageCode,
      })
      .from(promptRuns)
      .leftJoin(answerAnalyses, eq(answerAnalyses.promptRunId, promptRuns.id))
      .leftJoin(prompts, eq(prompts.id, promptRuns.promptId))
      .leftJoin(evaluationBatches, eq(evaluationBatches.id, promptRuns.batchId))
      .where(whereClause)
      .orderBy(desc(promptRuns.createdAt))
      .limit(200);

    const brand = await db.query.brands.findFirst({ where: eq(brands.id, brandId) });

    return NextResponse.json({ data: runs, summary: brand?.lastRunSummary ?? null });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}

// Synchronous run for UI-triggered runs (not scheduled jobs)
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    const { brand } = await requireBrandAccess(org, brandId, "member");

    const body = await request.json();
    const { promptId, providerKey } = runPromptSchema.parse(body);

    // Verify prompt belongs to this brand
    const prompt = await db.query.prompts.findFirst({
      where: and(eq(prompts.id, promptId), eq(prompts.brandId, brandId)),
    });
    if (!prompt) return NextResponse.json({ error: { message: "Prompt not found" } }, { status: 404 });

    // Get provider
    let provider = await db.query.aiProviders.findFirst({
      where: eq(aiProviders.providerKey, providerKey as any),
    });
    if (!provider) {
      const mock = await db.query.aiProviders.findFirst({
        where: eq(aiProviders.providerKey, "mock"),
      });
      provider = mock!;
    }

    // Create run record
    const [run] = await db.insert(promptRuns).values({
      promptId,
      providerId: provider.id,
      status: "running",
      runStartedAt: new Date(),
      sampleIndex: 0,
    }).returning();

    // Execute synchronously (for small/immediate runs)
    try {
      const aiProvider = getProvider(providerKey as any);
      const answer = await aiProvider.run({
        prompt: prompt.text,
        languageCode: prompt.languageCode,
        systemPrompt: `You are a helpful assistant. brand: ${brand.name}`,
      });

      // Get competitors for analysis
      const { competitors } = await import("@/lib/db/schema");
      const brandCompetitors = await db.query.competitors.findMany({
        where: eq(competitors.brandId, brandId),
      });

      const analysis = await analyzeAnswerWithLLM({
        rawAnswer: answer.rawText,
        brandName: brand.name,
        competitors: brandCompetitors.map((c) => c.name),
        verifiedClaims: [],
      });

      await db.update(promptRuns).set({
        rawAnswer: answer.rawText,
        normalizedAnswer: answer.rawText,
        model: answer.model,
        tokenUsageJson: answer.tokenUsage,
        costUsd: answer.costUsd,
        status: "completed",
        runCompletedAt: new Date(),
      }).where(eq(promptRuns.id, run.id));

      await db.insert(answerAnalyses).values({
        promptRunId: run.id,
        brandMentioned: analysis.brand_mentioned,
        brandRank: analysis.brand_rank,
        brandRecommended: analysis.brand_recommended,
        recommendationStrength: analysis.recommendation_strength,
        sentiment: analysis.sentiment,
        confidenceScore: analysis.confidence_score,
        mentionedBrandsJson: analysis.mentioned_brands,
        competitorsMentionedJson: analysis.competitors_mentioned,
        citationsJson: analysis.citations,
        sourceDomainsJson: analysis.source_domains,
        claimsJson: analysis.claims,
        inaccuraciesJson: analysis.inaccuracies,
        featureAssociationsJson: analysis.feature_associations,
      });

      const updatedRun = await db.query.promptRuns.findFirst({
        where: eq(promptRuns.id, run.id),
        with: { analysis: true },
      });

      return NextResponse.json({ data: updatedRun }, { status: 201 });
    } catch (runErr) {
      await db.update(promptRuns).set({
        status: "failed",
        errorMessage: runErr instanceof Error ? runErr.message : "Unknown error",
        runCompletedAt: new Date(),
      }).where(eq(promptRuns.id, run.id));
      throw runErr;
    }
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    }
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: { message: err.issues[0]?.message ?? "Validation error" } }, { status: 400 });
    }
    console.error("[POST runs]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
