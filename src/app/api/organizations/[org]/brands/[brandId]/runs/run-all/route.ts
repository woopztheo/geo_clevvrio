import { db } from "@/lib/db";
import {
  prompts, promptRuns, aiProviders, answerAnalyses,
  competitors, brands, evaluationBatches, promptModelAggregates, batchInsights,
  sourceEntities, sourceAppearances, competitorCandidates, visibilitySnapshots,
  visibilityEvents, competitorMentions, domains, urls,
} from "@/lib/db/schema";
import { requireBrandAccess, AuthError } from "@/lib/auth";
import { eq, and, sql } from "drizzle-orm";
import { deepAnalyze } from "@/lib/runs/analysis";
import { computeModelAggregate, computeBatchAggregate, type SampleGroup } from "@/lib/runs/aggregator";
import { classifyUrl, extractDomain } from "@/lib/runs/source-classifier";

interface RouteContext {
  params: Promise<{ org: string; brandId: string }>;
}

const MODELS = [
  { providerKey: "openai" as const, name: "GPT-4o", modelId: "openai/gpt-4o" },
  { providerKey: "anthropic" as const, name: "Claude Opus 4", modelId: "anthropic/claude-opus-4" },
  { providerKey: "gemini" as const, name: "Gemini 2.5 Pro", modelId: "google/gemini-2.5-pro" },
  { providerKey: "meta" as const, name: "Llama 3.3 70B", modelId: "meta-llama/llama-3.3-70b-instruct" },
  { providerKey: "xai" as const, name: "Grok 3", modelId: "x-ai/grok-3" },
];

const SAMPLES_PER_MODEL = 3;

async function askModel(modelId: string, question: string): Promise<{ text: string | null; latencyMs: number }> {
  const t0 = Date.now();
  if (!process.env.OPENROUTER_API_KEY) return { text: null, latencyMs: 0 };
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
        "X-Title": "clevvr.io",
      },
      body: JSON.stringify({
        model: modelId,
        max_tokens: 1024,
        temperature: 0.7,
        messages: [{ role: "user", content: question }],
      }),
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      console.error(`[OpenRouter ${modelId}]`, data.error ?? res.status);
      return { text: null, latencyMs: Date.now() - t0 };
    }
    return { text: data.choices?.[0]?.message?.content ?? null, latencyMs: Date.now() - t0 };
  } catch (err) {
    console.error(`[OpenRouter ${modelId}] fetch error`, err);
    return { text: null, latencyMs: Date.now() - t0 };
  }
}

async function upsertSourceEntity(
  brandId: string,
  organizationId: string,
  domain: string,
  sourceType: string,
  forBrand: boolean,
  isOwn: boolean,
): Promise<void> {
  await db
    .insert(sourceEntities)
    .values({
      brandId, organizationId, domain, sourceType, isOwnDomain: isOwn,
      appearanceCount: 1,
      brandAppearanceCount: forBrand ? 1 : 0,
      competitorAppearanceCount: forBrand ? 0 : 1,
      firstSeenAt: new Date(), lastSeenAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [sourceEntities.brandId, sourceEntities.domain],
      set: {
        appearanceCount: sql`${sourceEntities.appearanceCount} + 1`,
        brandAppearanceCount: forBrand ? sql`${sourceEntities.brandAppearanceCount} + 1` : sourceEntities.brandAppearanceCount,
        competitorAppearanceCount: !forBrand ? sql`${sourceEntities.competitorAppearanceCount} + 1` : sourceEntities.competitorAppearanceCount,
        lastSeenAt: new Date(),
      },
    });
}

async function upsertDomain(
  organizationId: string,
  domain: string,
): Promise<string | null> {
  try {
    const parts = domain.split(".");
    const rootDomain = parts.slice(-2).join(".");
    const [row] = await db
      .insert(domains)
      .values({ organizationId, domain, rootDomain, displayName: domain })
      .onConflictDoUpdate({
        target: [domains.organizationId, domains.domain],
        set: { lastSeenAt: new Date() },
      })
      .returning({ id: domains.id });
    return row?.id ?? null;
  } catch { return null; }
}

async function upsertUrl(
  organizationId: string,
  domainId: string | null,
  rawUrl: string,
  pageType = "other",
): Promise<string | null> {
  try {
    const [row] = await db
      .insert(urls)
      .values({ organizationId, domainId: domainId ?? undefined, rawUrl, canonicalUrl: rawUrl, pageType, crawlStatus: "pending" })
      .onConflictDoUpdate({
        target: [urls.organizationId, urls.rawUrl],
        set: { lastSeenAt: new Date() },
      })
      .returning({ id: urls.id });
    return row?.id ?? null;
  } catch { return null; }
}

async function recordCompetitorCandidate(
  brandId: string,
  name: string,
  promptText: string,
  knownNames: Set<string>,
): Promise<void> {
  if (knownNames.has(name.toLowerCase()) || name.length < 2 || name.length > 100) return;
  await db
    .insert(competitorCandidates)
    .values({ brandId, name, firstPromptText: promptText, appearanceCount: 1 })
    .onConflictDoUpdate({
      target: [competitorCandidates.brandId, competitorCandidates.name],
      set: { appearanceCount: sql`${competitorCandidates.appearanceCount} + 1`, updatedAt: new Date() },
    });
}

async function generateBatchInsights(
  brandName: string,
  agg: ReturnType<typeof computeBatchAggregate>,
): Promise<Array<{ type: string; severity: string; title: string; explanation: string; action: string }>> {
  if (!process.env.OPENROUTER_API_KEY) return [];

  const byModel = agg.byModel.map((m) => `${m.modelName}: ${Math.round(m.mentionRate * 100)}% mention, ${Math.round(m.recommendationRate * 100)}% rec, stability ${(m.stabilityScore * 100).toFixed(0)}%`).join("\n");
  const worstPrompts = agg.promptResults.filter((p) => p.mentionRate < 0.3).slice(0, 5).map((p) => `"${p.promptText}" (${Math.round(p.mentionRate * 100)}%)`).join("\n");
  const dominantComps = agg.dominantCompetitors.slice(0, 3).map((c) => `${c.name}: ${c.mentionCount} mentions, ${c.winCount} wins`).join("\n");

  const prompt = `AI visibility analysis for "${brandName}". ${agg.totalRuns} samples | mention ${Math.round(agg.overallMentionRate * 100)}% | rec ${Math.round(agg.overallRecommendationRate * 100)}% | SoAV ${Math.round(agg.shareOfAiVoice * 100)}% | consistency ${Math.round(agg.crossModelConsistency * 100)}%
By model:\n${byModel}\nWeakest prompts:\n${worstPrompts || "None"}\nCompetitor dominance:\n${dominantComps || "None"}
Return ONLY a JSON array of 5-7 objects: {"type":"model_bias"|"competitor_dominance"|"low_visibility"|"content_gap"|"instability"|"opportunity","severity":"critical"|"high"|"medium"|"low","title":"specific sentence with numbers","explanation":"2-3 sentences","action":"concrete action"}`;

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000", "X-Title": "clevvr.io" },
      body: JSON.stringify({ model: "openai/gpt-4o-mini", max_tokens: 2000, messages: [{ role: "user", content: prompt }] }),
    });
    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content ?? "[]";
    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

async function generateSummary(brandName: string, agg: ReturnType<typeof computeBatchAggregate>): Promise<string | null> {
  const byModel = agg.byModel.map((m) => `- ${m.modelName}: ${Math.round(m.mentionRate * 100)}% mentions, ${Math.round(m.recommendationRate * 100)}% rec`).join("\n");
  const prompt = `Short AI visibility summary for "${brandName}". ${agg.totalRuns} samples, mention ${Math.round(agg.overallMentionRate * 100)}%, rec ${Math.round(agg.overallRecommendationRate * 100)}%, SoAV ${Math.round(agg.shareOfAiVoice * 100)}%.
${byModel}
${agg.dominantCompetitors.length ? `Top competitor: ${agg.dominantCompetitors[0].name}` : ""}
3 paragraphs. No headers. No bullets. Specific numbers.
P1: Most important finding.
P2: Biggest model gap and competitor threat (one sentence each).
P3: Two or three specific content/positioning actions.`;

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000", "X-Title": "clevvr.io" },
      body: JSON.stringify({ model: "openai/gpt-4o-mini", max_tokens: 500, messages: [{ role: "user", content: prompt }] }),
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? null;
  } catch { return null; }
}

export async function POST(_req: Request, { params }: RouteContext) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`)); } catch { /* disconnected */ }
      };

      try {
        const { org, brandId } = await params;
        const { brand } = await requireBrandAccess(org, brandId, "member");

        const activePrompts = await db.query.prompts.findMany({
          where: and(eq(prompts.brandId, brandId), eq(prompts.active, true)),
        });

        if (activePrompts.length === 0) {
          send({ type: "error", message: "No active prompts — add some on the Prompts page first" });
          controller.close();
          return;
        }

        const totalPlanned = activePrompts.length * MODELS.length * SAMPLES_PER_MODEL;
        send({ type: "start", total: totalPlanned, prompts: activePrompts.length, models: MODELS.length, samples: SAMPLES_PER_MODEL });

        for (const model of MODELS) {
          await db.insert(aiProviders).values({ name: model.name, providerKey: model.providerKey, defaultModel: model.modelId, active: true })
            .onConflictDoUpdate({ target: aiProviders.providerKey, set: { name: model.name, defaultModel: model.modelId } });
        }
        const providerRecords = await db.query.aiProviders.findMany();
        const providerByKey = Object.fromEntries(providerRecords.map((p) => [p.providerKey, p]));

        const brandCompetitors = await db.query.competitors.findMany({ where: eq(competitors.brandId, brandId) });
        const competitorNames = brandCompetitors.map((c) => c.name);
        const knownCompetitorNames = new Set(competitorNames.map((n) => n.toLowerCase()));

        const ownDomain = (() => { try { return new URL(brand.websiteUrl).hostname.replace("www.", ""); } catch { return ""; } })();

        const [batch] = await db.insert(evaluationBatches).values({
          brandId,
          organizationId: brand.organizationId,
          status: "running",
          totalPlanned,
          samplesPerModel: SAMPLES_PER_MODEL,
          modelsJson: MODELS.map((m) => ({ key: m.providerKey, name: m.name, modelId: m.modelId })),
        }).returning();

        let completedCount = 0;
        const allSamples: SampleGroup[] = [];

        for (const prompt of activePrompts) {
          send({ type: "prompt_start", promptText: prompt.text.slice(0, 80) });

          await Promise.all(
            MODELS.map(async (model) => {
              const provider = providerByKey[model.providerKey];
              if (!provider) return;

              for (let sampleIdx = 0; sampleIdx < SAMPLES_PER_MODEL; sampleIdx++) {
                const [run] = await db.insert(promptRuns).values({
                  batchId: batch.id, promptId: prompt.id, providerId: provider.id,
                  status: "running", sampleIndex: sampleIdx, runStartedAt: new Date(),
                }).returning();

                const { text: rawAnswer, latencyMs } = await askModel(model.modelId, prompt.text);

                if (!rawAnswer) {
                  await db.update(promptRuns).set({ status: "failed", errorMessage: "No response from model", latencyMs, runCompletedAt: new Date() }).where(eq(promptRuns.id, run.id));
                  completedCount++;
                  send({ type: "progress", completed: completedCount, total: totalPlanned, modelName: model.name, status: "failed" });
                  continue;
                }

                const analysis = deepAnalyze({ rawAnswer, brandName: brand.name, competitors: competitorNames });

                await db.update(promptRuns).set({ rawAnswer, normalizedAnswer: rawAnswer, model: model.modelId, status: "completed", latencyMs, runCompletedAt: new Date() }).where(eq(promptRuns.id, run.id));

                const recStrength = analysis.recommendation_strength === "none" ? 0 : analysis.recommendation_strength === "weak" ? 0.33 : analysis.recommendation_strength === "moderate" ? 0.66 : 1;
                const posType = !analysis.brand_mentioned ? "absent" : analysis.brand_rank === 1 ? "first" : (analysis.brand_rank ?? 5) <= 3 ? "top3" : "listed";

                const [insertedAnalysis] = await db.insert(answerAnalyses).values({
                  promptRunId: run.id,
                  brandMentioned: analysis.brand_mentioned,
                  brandMentionCount: analysis.brand_mentioned ? 1 : 0,
                  brandRank: analysis.brand_rank,
                  brandPositionType: posType,
                  brandRecommended: analysis.brand_recommended,
                  recommendationStrength: recStrength,
                  sentiment: analysis.sentiment,
                  confidenceScore: analysis.confidence_score,
                  mentionedBrandsJson: analysis.mentioned_brands,
                  competitorsMentionedJson: analysis.competitors_mentioned,
                  citationsJson: analysis.citations.map((u) => ({ url: u })),
                  sourceDomainsJson: analysis.source_domains,
                  claimsJson: [],
                  inaccuraciesJson: analysis.inaccuracies,
                  featureAssociationsJson: analysis.features_brand,
                  mentionStrength: analysis.mention_strength,
                  answerType: analysis.answer_type,
                  buyingAdvice: analysis.buying_advice,
                  buyingIntentDetected: analysis.buying_advice,
                  competitorRanksJson: analysis.competitor_ranks,
                  featuresBrandJson: analysis.features_brand,
                  featuresCompetitorsJson: analysis.features_competitors,
                }).returning();

                // Competitor mentions
                if (insertedAnalysis) {
                  for (const compName of analysis.competitors_mentioned) {
                    const compRecord = brandCompetitors.find(c => c.name.toLowerCase() === compName.toLowerCase());
                    const compRank = (analysis.competitor_ranks as Record<string, number>)?.[compName] ?? null;
                    const compPosType = !compRank ? "listed" : compRank === 1 ? "first" : compRank <= 3 ? "top3" : "listed";
                    await db.insert(competitorMentions).values({
                      analysisId: insertedAnalysis.id,
                      promptRunId: run.id,
                      brandId,
                      competitorId: compRecord?.id ?? null,
                      competitorName: compName,
                      domain: compRecord ? (() => { try { return new URL(compRecord.websiteUrl ?? "").hostname.replace("www.", ""); } catch { return null; } })() : null,
                      mentionCount: 1,
                      rank: compRank,
                      recommended: compRank === 1,
                      recommendationStrength: compRank === 1 ? 0.8 : 0,
                      sentimentScore: 0.5,
                      sentimentLabel: "neutral",
                      positionType: compPosType,
                      reasonMentioned: "Mentioned in AI response",
                    }).onConflictDoNothing();
                  }
                }

                // Source tracking — upsert domains and urls, then record appearances
                for (const citUrl of analysis.citations) {
                  const domain = extractDomain(citUrl);
                  if (!domain) continue;
                  const sourceType = classifyUrl(citUrl, ownDomain);
                  const domainId = await upsertDomain(brand.organizationId, domain);
                  const urlId = await upsertUrl(brand.organizationId, domainId, citUrl);
                  await Promise.all([
                    upsertSourceEntity(brandId, brand.organizationId, domain, sourceType, analysis.brand_mentioned, domain === ownDomain),
                    db.insert(sourceAppearances).values({
                      promptRunId: run.id, brandId, domain, url: citUrl, sourceType,
                      domainId: domainId ?? undefined, urlId: urlId ?? undefined,
                      sourceConfidence: "explicit_citation", appearanceType: "citation",
                      forBrand: analysis.brand_mentioned,
                    }),
                  ]);
                }

                // Competitor candidate discovery
                for (const name of analysis.mentioned_brands) {
                  if (name.toLowerCase() !== brand.name.toLowerCase()) {
                    await recordCompetitorCandidate(brandId, name, prompt.text, knownCompetitorNames);
                  }
                }

                allSamples.push({
                  promptId: prompt.id, promptText: prompt.text,
                  providerKey: model.providerKey, modelId: model.modelId, modelName: model.name,
                  sampleIndex: sampleIdx, analysis,
                });

                completedCount++;
                send({
                  type: "progress", completed: completedCount, total: totalPlanned,
                  modelName: model.name, sampleIndex: sampleIdx + 1, samplesPerModel: SAMPLES_PER_MODEL,
                  promptText: prompt.text.length > 60 ? prompt.text.slice(0, 60) + "…" : prompt.text,
                  status: "completed", brandMentioned: analysis.brand_mentioned,
                });
              }
            })
          );

          // Per-prompt-per-model aggregates
          for (const model of MODELS) {
            const modelSamples = allSamples.filter((s) => s.promptId === prompt.id && s.providerKey === model.providerKey);
            if (!modelSamples.length) continue;
            const agg = computeModelAggregate(modelSamples, model.providerKey, model.modelId, model.name);
            await db.insert(promptModelAggregates).values({
              batchId: batch.id, promptId: prompt.id, providerKey: model.providerKey, modelId: model.modelId,
              samplesRun: agg.samplesRun, mentionRate: agg.mentionRate, recommendationRate: agg.recommendationRate,
              avgRank: agg.avgRank, medianRank: agg.medianRank, bestRank: agg.bestRank, worstRank: agg.worstRank,
              rankVariance: agg.rankVariance, sentimentDistJson: agg.sentimentDist,
              competitorMentionCountsJson: agg.competitorMentionCounts, stabilityScore: agg.stabilityScore, confidenceScore: agg.confidenceScore,
            });
          }
        }

        send({ type: "analysing" });
        const batchAgg = computeBatchAggregate(allSamples, MODELS.map((m) => ({ providerKey: m.providerKey, modelId: m.modelId, name: m.name })));

        send({ type: "insights" });
        const rawInsights = await generateBatchInsights(brand.name, batchAgg);
        for (const insight of rawInsights) {
          await db.insert(batchInsights).values({ batchId: batch.id, brandId, insightType: insight.type, severity: insight.severity, title: insight.title, explanation: insight.explanation, recommendedAction: insight.action });
        }
        // Normalize for SSE payload: rename `action` → `recommendedAction` to match UI interface
        const insights = rawInsights.map(({ action, ...rest }) => ({ ...rest, recommendedAction: action }));

        send({ type: "summarising" });
        const summary = await generateSummary(brand.name, batchAgg);

        const failed = totalPlanned - allSamples.length;
        await db.update(evaluationBatches).set({
          status: failed === totalPlanned ? "failed" : failed > 0 ? "partial" : "completed",
          completedCount: allSamples.length, failedCount: failed, completedAt: new Date(), summary,
          overallMentionRate: batchAgg.overallMentionRate, overallRecommendationRate: batchAgg.overallRecommendationRate,
          overallAvgRank: batchAgg.overallAvgRank, shareOfAiVoice: batchAgg.shareOfAiVoice,
        }).where(eq(evaluationBatches.id, batch.id));

        // Visibility snapshot for time-series
        if (allSamples.length > 0) {
          const aiVisibilityScore = Math.round(
            batchAgg.overallMentionRate * 40 +
            batchAgg.overallRecommendationRate * 35 +
            (batchAgg.overallAvgRank ? Math.max(0, 1 - (batchAgg.overallAvgRank - 1) / 10) * 25 : 0)
          );
          await db.insert(visibilitySnapshots).values({
            brandId, date: new Date(), aiVisibilityScore,
            shareOfVoice: batchAgg.shareOfAiVoice, mentionRate: batchAgg.overallMentionRate,
            averageRank: batchAgg.overallAvgRank, recommendationRate: batchAgg.overallRecommendationRate,
            promptsRun: activePrompts.length,
          });

          // Change event detection
          const prev = await db.query.visibilitySnapshots.findFirst({
            where: eq(visibilitySnapshots.brandId, brandId),
            orderBy: (t, { desc }) => [desc(t.date)],
            offset: 1,
          });
          if (prev?.mentionRate != null) {
            const delta = batchAgg.overallMentionRate - prev.mentionRate;
            if (Math.abs(delta) >= 0.1) {
              await db.insert(visibilityEvents).values({
                brandId, organizationId: brand.organizationId,
                eventType: delta > 0 ? "visibility_gain" : "visibility_loss",
                severity: Math.abs(delta) >= 0.2 ? "high" : "medium",
                title: delta > 0 ? `Mention rate up ${Math.round(Math.abs(delta) * 100)}pp` : `Mention rate down ${Math.round(Math.abs(delta) * 100)}pp`,
                batchId: batch.id,
              });
            }
          }
        }

        if (summary) {
          await db.update(brands).set({ lastRunSummary: summary }).where(eq(brands.id, brandId));
        }

        send({ type: "done", batchId: batch.id, completed: allSamples.length, total: totalPlanned, aggregate: batchAgg, insights, summary });

      } catch (err) {
        const message = err instanceof AuthError ? err.message : err instanceof Error ? err.message : "Internal server error";
        send({ type: "error", message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "Connection": "keep-alive" },
  });
}
