import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { prompts, promptSnapshots, evaluationBatches, promptModelAggregates } from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, desc, inArray } from "drizzle-orm";

const createPromptSchema = z.object({
  text: z.string().min(5).max(2000),
  languageCode: z.string().default("en"),
  intentType: z.string().optional(),
  persona: z.string().optional(),
  scheduleFrequency: z.enum(["daily", "weekly", "monthly", "custom"]).default("weekly"),
  priority: z.number().int().default(0),
});

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId);

    const brandPrompts = await db.select().from(prompts)
      .where(eq(prompts.brandId, brandId))
      .orderBy(desc(prompts.priority), desc(prompts.createdAt));

    if (brandPrompts.length === 0) return NextResponse.json({ data: [], batchId: null });

    // Latest two batches for delta
    const latestBatches = await db.select().from(evaluationBatches)
      .where(and(eq(evaluationBatches.brandId, brandId), eq(evaluationBatches.status, "completed")))
      .orderBy(desc(evaluationBatches.completedAt))
      .limit(2);

    const latestBatch = latestBatches[0];
    const prevBatch = latestBatches[1];
    const promptIds = brandPrompts.map(p => p.id);

    // Pull prompt_snapshots for latest + prev batch
    const [currentSnaps, prevSnaps] = await Promise.all([
      latestBatch
        ? db.select().from(promptSnapshots).where(
            and(inArray(promptSnapshots.promptId, promptIds), eq(promptSnapshots.batchId, latestBatch.id))
          )
        : Promise.resolve([]),
      prevBatch
        ? db.select().from(promptSnapshots).where(
            and(inArray(promptSnapshots.promptId, promptIds), eq(promptSnapshots.batchId, prevBatch.id))
          )
        : Promise.resolve([]),
    ]);

    // Also pull prompt_model_aggregates for model breakdown
    const aggregates = latestBatch
      ? await db.select().from(promptModelAggregates).where(eq(promptModelAggregates.batchId, latestBatch.id))
      : [];

    // Build per-model map for each prompt
    const modelMap: Record<string, Record<string, { mentionRate: number; recRate: number; avgRank: number | null }>> = {};
    for (const agg of aggregates) {
      if (!modelMap[agg.promptId]) modelMap[agg.promptId] = {};
      modelMap[agg.promptId][agg.providerKey] = {
        mentionRate: agg.mentionRate ?? 0,
        recRate: agg.recommendationRate ?? 0,
        avgRank: agg.avgRank,
      };
    }

    const enriched = brandPrompts.map(p => {
      const cur = currentSnaps.find(s => s.promptId === p.id);
      const prev = prevSnaps.find(s => s.promptId === p.id);
      const delta = (cur && prev) ? (cur.mentionRate - prev.mentionRate) : null;

      return {
        ...p,
        analytics: cur ? {
          mentionRate: cur.mentionRate,
          recRate: cur.recommendationRate,
          avgRank: cur.avgRank,
          bestRank: cur.bestRank,
          worstRank: cur.worstRank,
          stability: cur.stabilityScore,
          sov: cur.sov,
          topCompetitor: cur.topCompetitor,
          samplesRun: cur.samplesRun,
          mentionRateDelta: delta,
        } : null,
        byModel: modelMap[p.id] ?? {},
      };
    });

    return NextResponse.json({ data: enriched, batchId: latestBatch?.id ?? null });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    console.error("[prompts GET]", err);
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { org, brandId } = await params;
    await requireBrandAccess(org, brandId, "member");

    const body = await request.json();
    const data = createPromptSchema.parse(body);

    const [prompt] = await db.insert(prompts).values({
      brandId,
      text: data.text,
      languageCode: data.languageCode,
      intentType: data.intentType as any,
      persona: data.persona,
      scheduleFrequency: data.scheduleFrequency as any,
      priority: data.priority,
      createdBy: "user",
      active: true,
      nextRunAt: new Date(),
    }).returning();

    return NextResponse.json({ data: prompt }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: { message: err.message } }, { status: err.status });
    if (err instanceof z.ZodError) return NextResponse.json({ error: { message: err.issues[0]?.message ?? "Validation error" } }, { status: 400 });
    return NextResponse.json({ error: { message: "Internal server error" } }, { status: 500 });
  }
}
