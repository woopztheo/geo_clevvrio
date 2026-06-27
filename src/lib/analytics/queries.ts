/**
 * Centralized analytics query functions for the intelligence pipeline.
 * All 13 from the pipeline spec.
 */
import { db } from "@/lib/db";
import {
  sourceEntities, sourceAppearances, sourceScores,
  domains, urls, gapRecords, googleAiScans,
  promptRuns, answerAnalyses, prompts, competitorMentions,
  competitors, competitorCandidates, competitorSnapshots, competitorScores,
  visibilitySnapshots, trendEvents, sourceAnalyses,
} from "@/lib/db/schema";
import { eq, and, gte, lte, desc, asc, sql, count, avg, inArray, isNotNull } from "drizzle-orm";
import type { AnalyticsFilter } from "./filters";

// ─── 1. getOverviewAnalytics ─────────────────────────────────────────────────

export interface OverviewAnalytics {
  brandMentionRate: number;
  recommendationRate: number;
  shareOfVoice: number;
  avgRank: number | null;
  aiVisibilityScore: number;
  openGapCount: number;
  topCompetitor: string | null;
  topDomain: string | null;
}

export async function getOverviewAnalytics(filter: AnalyticsFilter): Promise<OverviewAnalytics> {
  const { brandId, dateFrom, dateTo } = filter;
  const dateToBuffer = new Date((dateTo ?? new Date()).getTime() + 86400000);

  const [snap] = await db
    .select()
    .from(visibilitySnapshots)
    .where(and(eq(visibilitySnapshots.brandId, brandId), lte(visibilitySnapshots.date, dateToBuffer)))
    .orderBy(desc(visibilitySnapshots.date))
    .limit(1);

  const [gapCnt] = await db
    .select({ c: count() })
    .from(gapRecords)
    .where(and(eq(gapRecords.brandId, brandId), eq(gapRecords.status, "open")));

  const [topComp] = await db
    .select({ competitorName: competitorMentions.competitorName, cnt: count() })
    .from(competitorMentions)
    .where(eq(competitorMentions.brandId, brandId))
    .groupBy(competitorMentions.competitorName)
    .orderBy(desc(count()))
    .limit(1);

  const [topDom] = await db
    .select({ domain: sourceEntities.domain, cnt: sourceEntities.appearanceCount })
    .from(sourceEntities)
    .where(eq(sourceEntities.brandId, brandId))
    .orderBy(desc(sourceEntities.appearanceCount))
    .limit(1);

  return {
    brandMentionRate: snap?.mentionRate ?? 0,
    recommendationRate: snap?.recommendationRate ?? 0,
    shareOfVoice: snap?.shareOfVoice ?? 0,
    avgRank: snap?.averageRank ?? null,
    aiVisibilityScore: snap?.aiVisibilityScore ?? 0,
    openGapCount: gapCnt?.c ?? 0,
    topCompetitor: topComp?.competitorName ?? null,
    topDomain: topDom?.domain ?? null,
  };
}

// ─── 2. getCompetitorCandidates ──────────────────────────────────────────────

export interface CandidateRow {
  id: string;
  name: string;
  domain: string | null;
  appearanceCount: number;
  status: string;
  discoveredFrom: string;
  createdAt: Date;
}

export async function getCompetitorCandidates(
  brandId: string,
  status?: string,
): Promise<CandidateRow[]> {
  const rows = await db
    .select()
    .from(competitorCandidates)
    .where(
      status
        ? and(eq(competitorCandidates.brandId, brandId), eq(competitorCandidates.status, status))
        : eq(competitorCandidates.brandId, brandId),
    )
    .orderBy(desc(competitorCandidates.appearanceCount));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    domain: r.domain,
    appearanceCount: r.appearanceCount,
    status: r.status,
    discoveredFrom: r.discoveredFrom,
    createdAt: r.createdAt,
  }));
}

// ─── 3. getSourceDomainAnalytics ─────────────────────────────────────────────

export interface SourceDomainRow {
  domain: string;
  sourceCategory: string | null;
  ownershipType: string | null;
  totalAppearances: number;
  brandAppearances: number;
  competitorAppearances: number;
  influenceScore: number | null;
  authorityScore: number | null;
  riskScore: number | null;
  gapScore: number | null;
  strengthScore: number | null;
  promptCount: number;
}

export async function getSourceDomainAnalytics(filter: AnalyticsFilter): Promise<SourceDomainRow[]> {
  const { brandId } = filter;

  const [sourceRows, scoreRows, appRows] = await Promise.all([
    db.select().from(sourceEntities).where(eq(sourceEntities.brandId, brandId)).orderBy(desc(sourceEntities.appearanceCount)).limit(200),
    db.select().from(sourceScores).where(eq(sourceScores.brandId, brandId)),
    db.select({ domain: sourceAppearances.domain, promptRunId: sourceAppearances.promptRunId })
      .from(sourceAppearances)
      .where(eq(sourceAppearances.brandId, brandId)),
  ]);

  const scoreMap = new Map(scoreRows.map((s) => [s.domain, s]));
  const domainPrompts: Record<string, Set<string>> = {};
  for (const a of appRows) {
    if (!domainPrompts[a.domain]) domainPrompts[a.domain] = new Set();
    domainPrompts[a.domain].add(a.promptRunId);
  }

  return sourceRows.map((e) => {
    const sc = scoreMap.get(e.domain);
    return {
      domain: e.domain,
      sourceCategory: e.sourceType,
      ownershipType: null,
      totalAppearances: e.appearanceCount,
      brandAppearances: e.brandAppearanceCount,
      competitorAppearances: e.competitorAppearanceCount,
      influenceScore: sc?.influenceScore ?? null,
      authorityScore: sc?.authorityScore ?? null,
      riskScore: sc?.riskScore ?? null,
      gapScore: sc?.gapScore ?? null,
      strengthScore: sc?.strengthScore ?? null,
      promptCount: domainPrompts[e.domain]?.size ?? 0,
    };
  });
}

// ─── 4. getUrlAnalytics ───────────────────────────────────────────────────────

export interface UrlRow {
  id: string;
  rawUrl: string;
  domain: string | null;
  pageType: string | null;
  crawlStatus: string | null;
  title: string | null;
  firstSeenAt: Date | null;
  lastSeenAt: Date | null;
}

export async function getUrlAnalytics(organizationId: string, limit = 200): Promise<UrlRow[]> {
  const rows = await db
    .select()
    .from(urls)
    .where(eq(urls.organizationId, organizationId))
    .orderBy(desc(urls.createdAt))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    rawUrl: r.rawUrl,
    domain: null,
    pageType: r.pageType,
    crawlStatus: r.crawlStatus,
    title: r.title,
    firstSeenAt: r.firstSeenAt,
    lastSeenAt: r.lastSeenAt,
  }));
}

// ─── 5. getGoogleAioAnalytics ─────────────────────────────────────────────────

export interface AioAnalytics {
  totalScans: number;
  hasAioRate: number;
  brandInAioRate: number;
  avgBrandOrganicPosition: number | null;
  topCitedDomains: { domain: string; count: number }[];
  recentScans: Array<{
    query: string;
    hasAiOverview: boolean;
    brandInAiOverview: boolean;
    brandOrganicPosition: number | null;
    scannedAt: Date;
  }>;
}

export async function getGoogleAioAnalytics(
  brandId: string,
  days = 90,
): Promise<AioAnalytics> {
  const since = new Date(Date.now() - days * 86400000);
  const scans = await db
    .select()
    .from(googleAiScans)
    .where(and(eq(googleAiScans.brandId, brandId), gte(googleAiScans.scannedAt, since)))
    .orderBy(desc(googleAiScans.scannedAt))
    .limit(500);

  const total = scans.length;
  const withAio = scans.filter((s) => s.hasAiOverview).length;
  const brandInAio = scans.filter((s) => s.brandInAiOverview).length;
  const positions = scans.map((s) => s.brandOrganicPosition).filter((p): p is number => p != null);
  const avgPos = positions.length > 0 ? positions.reduce((a, b) => a + b, 0) / positions.length : null;

  const domainCounts: Record<string, number> = {};
  for (const scan of scans) {
    for (const cited of (scan.aiOverviewCitedDomains ?? [])) {
      domainCounts[cited.domain] = (domainCounts[cited.domain] ?? 0) + 1;
    }
  }
  const topCitedDomains = Object.entries(domainCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([domain, count]) => ({ domain, count }));

  return {
    totalScans: total,
    hasAioRate: total > 0 ? withAio / total : 0,
    brandInAioRate: total > 0 ? brandInAio / total : 0,
    avgBrandOrganicPosition: avgPos,
    topCitedDomains,
    recentScans: scans.slice(0, 20).map((s) => ({
      query: s.query,
      hasAiOverview: s.hasAiOverview,
      brandInAiOverview: s.brandInAiOverview,
      brandOrganicPosition: s.brandOrganicPosition,
      scannedAt: s.scannedAt,
    })),
  };
}

// ─── 6. getGapRecords ────────────────────────────────────────────────────────

export interface GapRow {
  id: string;
  gapType: string;
  domain: string;
  sourceType: string | null;
  opportunityScore: number;
  competitorCount: number;
  brandCount: number;
  priority: string;
  status: string;
  affectedPrompts: string[];
  competitors: string[];
  ourStatus: string | null;
  competitorStatus: string | null;
  trend: string | null;
}

export async function getGapRecords(
  brandId: string,
  status?: string,
  gapType?: string,
): Promise<GapRow[]> {
  const conditions = [eq(gapRecords.brandId, brandId)];
  if (status) conditions.push(eq(gapRecords.status, status));
  if (gapType) conditions.push(eq(gapRecords.gapType, gapType));

  const rows = await db
    .select()
    .from(gapRecords)
    .where(and(...conditions))
    .orderBy(desc(gapRecords.opportunityScore))
    .limit(200);

  return rows.map((r) => ({
    id: r.id,
    gapType: r.gapType,
    domain: r.domain,
    sourceType: r.sourceType,
    opportunityScore: r.opportunityScore,
    competitorCount: r.competitorCount,
    brandCount: r.brandCount,
    priority: r.priority,
    status: r.status,
    affectedPrompts: r.affectedPromptsJson ?? [],
    competitors: r.competitorsJson ?? [],
    ourStatus: r.ourStatus ?? null,
    competitorStatus: r.competitorStatus ?? null,
    trend: r.trend ?? null,
  }));
}

// ─── 7. getRecentEvidence ────────────────────────────────────────────────────

export interface EvidenceRow {
  runId: string;
  promptText: string;
  model: string | null;
  brandMentioned: boolean;
  brandRank: number | null;
  brandPositionType: string | null;
  recommended: boolean;
  competitorsMentioned: string[];
  sourceDomains: string[];
  sentiment: string | null;
  createdAt: Date;
  rawAnswer: string | null;
}

export async function getRecentEvidence(
  brandId: string,
  limit = 50,
): Promise<EvidenceRow[]> {
  const brandPrompts = await db
    .select({ id: prompts.id })
    .from(prompts)
    .where(eq(prompts.brandId, brandId));
  if (!brandPrompts.length) return [];

  const promptIds = brandPrompts.map((p) => p.id);
  const runs = await db
    .select({ run: promptRuns, analysis: answerAnalyses, prompt: prompts })
    .from(promptRuns)
    .leftJoin(answerAnalyses, eq(answerAnalyses.promptRunId, promptRuns.id))
    .leftJoin(prompts, eq(prompts.id, promptRuns.promptId))
    .where(and(inArray(promptRuns.promptId, promptIds), eq(promptRuns.status, "completed")))
    .orderBy(desc(promptRuns.createdAt))
    .limit(limit);

  return runs.map((r) => ({
    runId: r.run.id,
    promptText: r.prompt?.text ?? "",
    model: r.run.model,
    brandMentioned: r.analysis?.brandMentioned ?? false,
    brandRank: r.analysis?.brandRank ?? null,
    brandPositionType: r.analysis?.brandPositionType ?? null,
    recommended: r.analysis?.brandRecommended ?? false,
    competitorsMentioned: r.analysis?.competitorsMentionedJson ?? [],
    sourceDomains: r.analysis?.sourceDomainsJson ?? [],
    sentiment: r.analysis?.sentiment ?? null,
    createdAt: r.run.createdAt,
    rawAnswer: r.run.rawAnswer,
  }));
}

// ─── 8. getTrendSeries ───────────────────────────────────────────────────────

export interface TrendPoint {
  date: Date;
  mentionRate: number;
  recommendationRate: number;
  shareOfVoice: number;
  avgRank: number | null;
  aiVisibilityScore: number | null;
}

export async function getTrendSeries(
  brandId: string,
  days = 90,
): Promise<{ brand: TrendPoint[]; competitors: { name: string; data: { date: Date; mentionRate: number; sov: number }[] }[] }> {
  const since = new Date(Date.now() - days * 86400000);

  const brandSnaps = await db
    .select()
    .from(visibilitySnapshots)
    .where(and(eq(visibilitySnapshots.brandId, brandId), gte(visibilitySnapshots.date, since)))
    .orderBy(asc(visibilitySnapshots.date));

  const compList = await db
    .select()
    .from(competitors)
    .where(eq(competitors.brandId, brandId))
    .limit(5);

  const compSnapData = compList.length
    ? await db
        .select()
        .from(competitorSnapshots)
        .where(and(eq(competitorSnapshots.brandId, brandId), inArray(competitorSnapshots.competitorId, compList.map((c) => c.id)), gte(competitorSnapshots.date, since)))
        .orderBy(asc(competitorSnapshots.date))
    : [];

  return {
    brand: brandSnaps.map((s) => ({
      date: s.date,
      mentionRate: s.mentionRate ?? 0,
      recommendationRate: s.recommendationRate ?? 0,
      shareOfVoice: s.shareOfVoice ?? 0,
      avgRank: s.averageRank ?? null,
      aiVisibilityScore: s.aiVisibilityScore ?? null,
    })),
    competitors: compList.map((c) => ({
      name: c.name,
      data: compSnapData
        .filter((s) => s.competitorId === c.id)
        .map((s) => ({ date: s.date, mentionRate: s.mentionRate, sov: s.shareOfVoice })),
    })),
  };
}

// ─── 9. getSourceFlowGraph ───────────────────────────────────────────────────

export interface SourceFlowNode {
  id: string;
  type: "brand" | "competitor" | "source";
  label: string;
  value: number;
}

export interface SourceFlowEdge {
  source: string;
  target: string;
  value: number;
}

export async function getSourceFlowGraph(
  brandId: string,
  limit = 15,
): Promise<{ nodes: SourceFlowNode[]; edges: SourceFlowEdge[] }> {
  const topSources = await db
    .select()
    .from(sourceEntities)
    .where(eq(sourceEntities.brandId, brandId))
    .orderBy(desc(sourceEntities.appearanceCount))
    .limit(limit);

  const topComps = await db
    .select()
    .from(competitors)
    .where(eq(competitors.brandId, brandId))
    .limit(8);

  const nodes: SourceFlowNode[] = [
    { id: "brand", type: "brand", label: "Brand", value: 100 },
    ...topComps.map((c) => ({ id: `comp:${c.id}`, type: "competitor" as const, label: c.name, value: 50 })),
    ...topSources.map((s) => ({ id: `src:${s.domain}`, type: "source" as const, label: s.domain, value: s.appearanceCount })),
  ];

  const edges: SourceFlowEdge[] = [];
  for (const s of topSources) {
    if (s.brandAppearanceCount > 0) {
      edges.push({ source: `src:${s.domain}`, target: "brand", value: s.brandAppearanceCount });
    }
    for (const c of topComps) {
      // Approximate competitor-source connections from competitor appearances
      const compShare = s.competitorAppearanceCount / Math.max(1, topComps.length);
      if (compShare > 0) {
        edges.push({ source: `src:${s.domain}`, target: `comp:${c.id}`, value: Math.round(compShare) });
      }
    }
  }

  return { nodes, edges };
}

// ─── 10. getCompetitorSourceFootprint ────────────────────────────────────────

export interface CompetitorSourceFootprintRow {
  competitorName: string;
  competitorId: string;
  mentionRate: number;
  recommendationRate: number;
  avgRank: number | null;
  shareOfVoice: number;
  sourceFootprint: number;
  topSources: string[];
  sentiment: string;
  delta7d: number | null;
}

export async function getCompetitorSourceFootprint(
  brandId: string,
): Promise<CompetitorSourceFootprintRow[]> {
  const scoreRows = await db
    .select()
    .from(competitorScores)
    .where(eq(competitorScores.brandId, brandId))
    .orderBy(desc(competitorScores.shareOfVoice));

  const compRows = await db
    .select()
    .from(competitors)
    .where(eq(competitors.brandId, brandId));

  const compMap = new Map(compRows.map((c) => [c.id, c]));

  const recentMentions = await db
    .select({ competitorName: competitorMentions.competitorName, domain: competitorMentions.domain })
    .from(competitorMentions)
    .where(eq(competitorMentions.brandId, brandId))
    .limit(5000);

  const compSources: Record<string, Set<string>> = {};
  for (const m of recentMentions) {
    if (!compSources[m.competitorName]) compSources[m.competitorName] = new Set();
    if (m.domain) compSources[m.competitorName].add(m.domain);
  }

  return scoreRows.map((s) => {
    const comp = compMap.get(s.competitorId);
    const sourcesSet = comp ? compSources[comp.name] ?? new Set() : new Set();
    return {
      competitorName: comp?.name ?? s.competitorId,
      competitorId: s.competitorId,
      mentionRate: s.mentionRate ?? 0,
      recommendationRate: s.recommendationRate ?? 0,
      avgRank: s.avgRank ?? null,
      shareOfVoice: s.shareOfVoice ?? 0,
      sourceFootprint: s.sourceFootprint ?? sourcesSet.size,
      topSources: Array.from(sourcesSet).slice(0, 5) as string[],
      sentiment: s.sentimentScore != null && s.sentimentScore > 0.6 ? "positive" : s.sentimentScore != null && s.sentimentScore < 0.4 ? "negative" : "neutral",
      delta7d: null,
    };
  });
}

// ─── 11. getSourceAnalyticsByCategory ────────────────────────────────────────

export interface SourceCategoryRow {
  category: string;
  domainCount: number;
  totalAppearances: number;
  brandAppearances: number;
  avgInfluenceScore: number;
  avgGapScore: number;
}

export async function getSourceAnalyticsByCategory(
  brandId: string,
): Promise<SourceCategoryRow[]> {
  const rows = await db
    .select({
      sourceType: sourceEntities.sourceType,
      totalApps: sql<number>`SUM(${sourceEntities.appearanceCount})`,
      brandApps: sql<number>`SUM(${sourceEntities.brandAppearanceCount})`,
      domainCnt: count(),
    })
    .from(sourceEntities)
    .where(eq(sourceEntities.brandId, brandId))
    .groupBy(sourceEntities.sourceType)
    .orderBy(desc(sql`SUM(${sourceEntities.appearanceCount})`));

  return rows.map((r) => ({
    category: r.sourceType,
    domainCount: Number(r.domainCnt),
    totalAppearances: Number(r.totalApps),
    brandAppearances: Number(r.brandApps),
    avgInfluenceScore: 0,
    avgGapScore: 0,
  }));
}

// ─── 12. getPromptCompetitorMatrix ───────────────────────────────────────────

export interface PromptCompetitorMatrix {
  promptId: string;
  promptText: string;
  competitors: Record<string, { mentionCount: number; recommended: boolean; avgRank: number | null }>;
}

export async function getPromptCompetitorMatrix(
  brandId: string,
  limit = 20,
): Promise<PromptCompetitorMatrix[]> {
  const brandPrompts = await db
    .select({ id: prompts.id, text: prompts.text })
    .from(prompts)
    .where(eq(prompts.brandId, brandId))
    .limit(limit);

  if (!brandPrompts.length) return [];
  const promptIds = brandPrompts.map((p) => p.id);

  const mentionRows = await db
    .select({
      promptRunId: competitorMentions.promptRunId,
      competitorName: competitorMentions.competitorName,
      rank: competitorMentions.rank,
      recommended: competitorMentions.recommended,
    })
    .from(competitorMentions)
    .innerJoin(promptRuns, eq(promptRuns.id, competitorMentions.promptRunId))
    .where(inArray(promptRuns.promptId, promptIds));

  const runToPrompt: Record<string, string> = {};
  const runRows = await db
    .select({ id: promptRuns.id, promptId: promptRuns.promptId })
    .from(promptRuns)
    .where(inArray(promptRuns.promptId, promptIds));
  for (const r of runRows) runToPrompt[r.id] = r.promptId;

  const matrix: Record<string, Record<string, { count: number; recommended: boolean; ranks: number[] }>> = {};
  for (const p of brandPrompts) matrix[p.id] = {};

  for (const m of mentionRows) {
    const promptId = runToPrompt[m.promptRunId];
    if (!promptId || !matrix[promptId]) continue;
    if (!matrix[promptId][m.competitorName]) matrix[promptId][m.competitorName] = { count: 0, recommended: false, ranks: [] };
    matrix[promptId][m.competitorName].count++;
    if (m.recommended) matrix[promptId][m.competitorName].recommended = true;
    if (m.rank) matrix[promptId][m.competitorName].ranks.push(m.rank);
  }

  return brandPrompts.map((p) => ({
    promptId: p.id,
    promptText: p.text,
    competitors: Object.fromEntries(
      Object.entries(matrix[p.id] ?? {}).map(([name, d]) => [
        name,
        {
          mentionCount: d.count,
          recommended: d.recommended,
          avgRank: d.ranks.length ? d.ranks.reduce((a, b) => a + b, 0) / d.ranks.length : null,
        },
      ]),
    ),
  }));
}

// ─── 13. getTrendEvents ──────────────────────────────────────────────────────

export interface TrendEventRow {
  id: string;
  eventType: string;
  severity: string;
  title: string;
  description: string | null;
  entityType: string | null;
  entityName: string | null;
  metricName: string | null;
  prevValue: number | null;
  currValue: number | null;
  delta: number | null;
  date: Date;
}

export async function getTrendEventsList(
  brandId: string,
  days = 30,
  limit = 50,
): Promise<TrendEventRow[]> {
  const since = new Date(Date.now() - days * 86400000);
  const rows = await db
    .select()
    .from(trendEvents)
    .where(and(eq(trendEvents.brandId, brandId), gte(trendEvents.date, since)))
    .orderBy(desc(trendEvents.date))
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    eventType: r.eventType,
    severity: r.severity,
    title: r.title,
    description: r.description,
    entityType: r.entityType,
    entityName: r.entityName,
    metricName: r.metricName,
    prevValue: r.prevValue,
    currValue: r.currValue,
    delta: r.delta,
    date: r.date,
  }));
}
