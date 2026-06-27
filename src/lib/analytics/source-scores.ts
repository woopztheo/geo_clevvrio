import { db } from "@/lib/db";
import { sourceEntities, sourceScores, competitorScores, competitors, competitorSnapshots, visibilitySnapshots } from "@/lib/db/schema";
import { eq, and, gte, desc } from "drizzle-orm";

export interface SourceScore {
  domain: string;
  sourceType: string;
  influenceScore: number;
  authorityScore: number;
  riskScore: number;
  gapScore: number;
  strengthScore: number;
  sentimentTowardBrand: number;
}

function authorityFromType(sourceType: string): number {
  const map: Record<string, number> = {
    own_domain: 90,
    government_official: 95,
    reference_wiki: 80,
    review_site: 75,
    news_media: 70,
    marketplace_directory: 65,
    documentation: 70,
    academic_research: 85,
    blog_publication: 50,
    ugc_community: 40,
    social_media: 35,
    competitor_domain: 60,
    app_marketplace: 60,
    unknown: 30,
  };
  return map[sourceType] ?? 30;
}

export function computeSourceScore(entity: {
  domain: string;
  sourceType: string;
  appearanceCount: number;
  brandAppearanceCount: number;
  competitorAppearanceCount: number;
}): SourceScore {
  const { appearanceCount, brandAppearanceCount, competitorAppearanceCount, sourceType } = entity;
  const total = Math.max(1, appearanceCount);
  const brandRatio = brandAppearanceCount / total;
  const compRatio = competitorAppearanceCount / total;

  const influenceScore = Math.min(100, Math.round(
    Math.min(appearanceCount / 20, 1) * 60 +
    (competitorAppearanceCount > 0 ? 25 : 0) +
    (brandAppearanceCount > 0 ? 15 : 0)
  ));

  const typeAuthority = authorityFromType(sourceType);
  const authorityScore = Math.min(100, Math.round(
    typeAuthority * 0.8 + Math.min(appearanceCount / 10, 1) * 20
  ));

  const riskScore = Math.min(100, Math.round(
    (compRatio > brandRatio ? (compRatio - brandRatio) * 80 : 0) +
    (brandAppearanceCount === 0 && competitorAppearanceCount > 0 ? 20 : 0)
  ));

  const gapScore = Math.min(100, Math.round(
    influenceScore * 0.5 +
    (competitorAppearanceCount > brandAppearanceCount ? (compRatio - brandRatio) * 40 : 0) +
    (brandAppearanceCount === 0 ? 10 : 0)
  ));

  const strengthScore = Math.min(100, Math.round(
    influenceScore * 0.35 +
    authorityScore * 0.35 +
    brandRatio * 100 * 0.20 +
    (1 - compRatio) * 10
  ));

  const sentimentTowardBrand = brandAppearanceCount > 0
    ? Math.min(1, Math.max(-1, brandRatio * 2 - 0.5))
    : -0.3;

  return {
    domain: entity.domain,
    sourceType,
    influenceScore,
    authorityScore,
    riskScore,
    gapScore,
    strengthScore,
    sentimentTowardBrand,
  };
}

export async function upsertSourceScores(brandId: string): Promise<number> {
  const entities = await db.select().from(sourceEntities)
    .where(eq(sourceEntities.brandId, brandId));

  let count = 0;
  for (const entity of entities) {
    const score = computeSourceScore(entity);
    await db.insert(sourceScores).values({
      brandId,
      domain: entity.domain,
      influenceScore: score.influenceScore,
      authorityScore: score.authorityScore,
      sentimentTowardBrand: score.sentimentTowardBrand,
      riskScore: score.riskScore,
      gapScore: score.gapScore,
      strengthScore: score.strengthScore,
      computedAt: new Date(),
    }).onConflictDoUpdate({
      target: [sourceScores.brandId, sourceScores.domain],
      set: {
        influenceScore: score.influenceScore,
        authorityScore: score.authorityScore,
        sentimentTowardBrand: score.sentimentTowardBrand,
        riskScore: score.riskScore,
        gapScore: score.gapScore,
        strengthScore: score.strengthScore,
        computedAt: new Date(),
      },
    });
    count++;
  }
  return count;
}

export async function upsertCompetitorScores(brandId: string): Promise<number> {
  const allCompetitors = await db.select().from(competitors)
    .where(and(eq(competitors.brandId, brandId), eq(competitors.active, true)));

  if (allCompetitors.length === 0) return 0;

  const dateFrom90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const dateFrom30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const dateTo = new Date(Date.now() + 86_400_000);

  const [snaps30, snaps90, brandSnaps] = await Promise.all([
    db.select().from(competitorSnapshots).where(and(
      eq(competitorSnapshots.brandId, brandId),
      gte(competitorSnapshots.date, dateFrom30),
    )),
    db.select().from(competitorSnapshots).where(and(
      eq(competitorSnapshots.brandId, brandId),
      gte(competitorSnapshots.date, dateFrom90),
    )),
    db.select({ mentionRate: visibilitySnapshots.mentionRate })
      .from(visibilitySnapshots)
      .where(and(
        eq(visibilitySnapshots.brandId, brandId),
        gte(visibilitySnapshots.date, dateFrom30),
      ))
      .orderBy(desc(visibilitySnapshots.date))
      .limit(30),
  ]);

  function avg(vals: (number | null | undefined)[]): number {
    const valid = vals.filter(v => v != null) as number[];
    return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
  }

  const brandRate = avg(brandSnaps.map(s => s.mentionRate));
  const totalRate = brandRate + allCompetitors.reduce((sum, comp) => {
    const cSnaps = snaps30.filter(s => s.competitorId === comp.id);
    return sum + avg(cSnaps.map(s => s.mentionRate));
  }, 0);

  let count = 0;
  for (const comp of allCompetitors) {
    const c30 = snaps30.filter(s => s.competitorId === comp.id);
    const c90 = snaps90.filter(s => s.competitorId === comp.id);

    const mentionRate30 = avg(c30.map(s => s.mentionRate));
    const mentionRate60 = avg(c90.filter((_, i) => i < c90.length / 2).map(s => s.mentionRate));
    const sov = totalRate > 0 ? mentionRate30 / totalRate : 0;
    const momentum = mentionRate60 > 0 ? (mentionRate30 - mentionRate60) / mentionRate60 : 0;

    // promptWins: prompts where this competitor ranks better than brand
    const promptWins = c30.filter(s => {
      const compRank = s.avgRank;
      return compRank != null && compRank <= 2;
    }).length;

    await db.insert(competitorScores).values({
      brandId,
      competitorId: comp.id,
      mentionRate: mentionRate30,
      recommendationRate: avg(c30.map(s => s.recommendationRate)),
      avgRank: avg(c30.map(s => s.avgRank)) || null,
      shareOfVoice: sov,
      sentimentScore: 0.5,
      promptWins,
      promptLosses: Math.max(0, c30.length - promptWins),
      aioAppearances: 0,
      sourceFootprint: 0,
      urlFootprint: 0,
      momentumScore: Math.min(1, Math.max(-1, momentum)),
      computedAt: new Date(),
    }).onConflictDoUpdate({
      target: [competitorScores.brandId, competitorScores.competitorId],
      set: {
        mentionRate: mentionRate30,
        recommendationRate: avg(c30.map(s => s.recommendationRate)),
        avgRank: avg(c30.map(s => s.avgRank)) || null,
        shareOfVoice: sov,
        momentumScore: Math.min(1, Math.max(-1, momentum)),
        computedAt: new Date(),
      },
    });
    count++;
  }
  return count;
}
