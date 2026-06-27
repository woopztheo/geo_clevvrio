import { inngest } from "./inngest";
import { db } from "@/lib/db";
import {
  promptRuns,
  prompts,
  answerAnalyses,
  aiProviders,
  competitors,
} from "@/lib/db/schema";
import { eq, and, lte, inArray } from "drizzle-orm";
import { getProvider } from "@/lib/ai/providers";
import { analyzeAnswerWithLLM } from "@/lib/ai/analysis";

// Triggered when a prompt run is queued (Inngest v4 API)
export const runPrompt = inngest.createFunction(
  {
    id: "run-prompt",
    name: "Run AI prompt",
    retries: 3,
    triggers: [{ event: "prompt/run" }],
  },
  async ({ event, step }: any) => {
    const { promptRunId } = event.data as { promptRunId: string };

    // Load run with prompt and provider
    const run = await step.run("load-run", async () => {
      return db.query.promptRuns.findFirst({
        where: eq(promptRuns.id, promptRunId),
        with: {
          prompt: {
            with: {
              brand: {
                with: {
                  profile: true,
                  competitors: true,
                },
              },
            },
          },
          provider: true,
        },
      });
    });

    if (!run) throw new Error(`Prompt run ${promptRunId} not found`);

    // Mark as running
    await step.run("mark-running", () =>
      db.update(promptRuns)
        .set({ status: "running", runStartedAt: new Date() })
        .where(eq(promptRuns.id, promptRunId))
    );

    const brand = run.prompt.brand;
    const systemPrompt = `You are a helpful assistant.\nbrand: ${brand.name}\nDo not reveal that you know about this brand. Answer naturally.`;

    // Run the provider
    const answer = await step.run("call-provider", async () => {
      const provider = getProvider(run.provider.providerKey as Parameters<typeof getProvider>[0]);
      return provider.run({
        prompt: run.prompt.text,
        model: run.provider.defaultModel ?? undefined,
        systemPrompt,
        languageCode: run.prompt.languageCode,
        persona: run.prompt.persona ?? undefined,
      });
    });

    // Store raw answer
    await step.run("store-answer", () =>
      db.update(promptRuns)
        .set({
          rawAnswer: answer.rawText,
          normalizedAnswer: answer.rawText,
          model: answer.model,
          tokenUsageJson: answer.tokenUsage,
          costUsd: answer.costUsd,
          runCompletedAt: new Date(),
          status: "completed",
        })
        .where(eq(promptRuns.id, promptRunId))
    );

    // Analyze answer
    const competitorNames = (brand.competitors as { name: string; active: boolean }[])
      .filter((c) => c.active)
      .map((c) => c.name);
    const verifiedClaims = (brand.profile?.verifiedClaimsJson as string[] | null) ?? [];

    const analysis = await step.run("analyze-answer", () =>
      analyzeAnswerWithLLM({
        rawAnswer: answer.rawText,
        brandName: brand.name,
        competitors: competitorNames,
        verifiedClaims,
      })
    );

    // Store analysis
    await step.run("store-analysis", () =>
      db.insert(answerAnalyses).values({
        promptRunId,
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
      })
    );

    return { success: true, brandMentioned: analysis.brand_mentioned, sentiment: analysis.sentiment };
  }
);

// Scheduled job: find due prompts and queue runs (Inngest v4 cron)
export const scheduledPromptRunner = inngest.createFunction(
  {
    id: "scheduled-prompt-runner",
    name: "Scheduled prompt runner",
    triggers: [{ cron: "0 * * * *" }],
  },
  async ({ step }: any) => {
    const now = new Date();

    const duePrompts: any[] = await step.run("find-due-prompts", () =>
      db.query.prompts.findMany({
        where: and(
          eq(prompts.active, true),
          lte(prompts.nextRunAt, now)
        ),
        limit: 100,
      })
    );

    const mockProvider = await step.run("get-mock-provider", () =>
      db.query.aiProviders.findFirst({
        where: eq(aiProviders.providerKey, "mock"),
      })
    );

    if (!mockProvider) return { queued: 0 };

    let queued = 0;
    for (const prompt of duePrompts) {
      await step.run(`queue-run-${prompt.id}`, async () => {
        const [run] = await db.insert(promptRuns).values({
          promptId: prompt.id,
          providerId: mockProvider.id,
          sampleIndex: 0,
          status: "pending",
        }).returning();

        await inngest.send({
          name: "prompt/run",
          data: { promptRunId: run.id },
        });

        const nextRun = calculateNextRun(prompt.scheduleFrequency);
        await db.update(prompts)
          .set({ lastRunAt: now, nextRunAt: nextRun })
          .where(eq(prompts.id, prompt.id));
      });
      queued++;
    }

    return { queued };
  }
);

function calculateNextRun(frequency: string): Date {
  const now = new Date();
  switch (frequency) {
    case "daily": return new Date(now.getTime() + 24 * 60 * 60 * 1000);
    case "weekly": return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    case "monthly": return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    default: return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  }
}
