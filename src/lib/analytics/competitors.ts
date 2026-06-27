import { db } from "@/lib/db";
import {
  competitorSnapshots, competitors, visibilitySnapshots,
} from "@/lib/db/schema";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { AnalyticsFilter, defaultDateRange, prevPeriod } from "./filters";

export interface CompetitorRow {
  id: string;
  name: string;
  domain: string | null;
  mentionRate: number;
  recommendationRate: number;
  avgRank: number | null;
  shareOfVoice: number;
  mentionRateDelta: number | null;
  sovDelta: number | null;
  promptsMentioned: number;
  promptsTotal: number;
  trend: "up" | "down" | "flat";
}

export interface SovResult {
  brandSov: number;
  totalMentionRate: number;
  competitorSovs: { id: string; name: string; sov: number; mentionRate: number }[];
  warning: string | null;
}

function avg_of(vals: (number | null | undefined)[]): number | null {
  const valid = vals.filter(v => v != null) as number[];
  return valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}

async function getBrandMentionRate(brandId: string, dateFrom: Date, dateTo: Date): Promise<number> {
  const snaps = await db.select({ mentionRate: visibilitySnapshots.mentionRate })
    .from(visibilitySnapshots)
    .where(and(
      eq(visibilitySnapshots.brandId, brandId),
      gte(visibilitySnapshots.date, dateFrom),
      lte(visibilitySnapshots.date, dateTo),
    ))
    .orderBy(desc(visibilitySnapshots.date))
    .limit(30);
  return avg_of(snaps.map(s => s.mentionRate)) ?? 0;
}

export async function getCompetitorLeaderboard(filter: AnalyticsFilter): Promise<CompetitorRow[]> {
  const { dateFrom, dateTo } = filter.dateFrom && filter.dateTo
    ? { dateFrom: filter.dateFrom, dateTo: filter.dateTo }
    : defaultDateRange(30);

  const { dateFrom: prevFrom, dateTo: prevTo } = prevPeriod(dateFrom, dateTo);

  const allCompetitors = await db.select().from(competitors)
    .where(and(eq(competitors.brandId, filter.brandId), eq(competitors.active, true)));

  if (allCompetitors.length === 0) return [];

  const [currentSnaps, prevSnaps, brandRate] = await Promise.all([
    db.select().from(competitorSnapshots).where(and(
      eq(competitorSnapshots.brandId, filter.brandId),
      gte(competitorSnapshots.date, dateFrom),
      lte(competitorSnapshots.date, dateTo),
    )),
    db.select().from(competitorSnapshots).where(and(
      eq(competitorSnapshots.brandId, filter.brandId),
      gte(competitorSnapshots.date, prevFrom),
      lte(competitorSnapshots.date, prevTo),
    )),
    getBrandMentionRate(filter.brandId, dateFrom, dateTo),
  ]);

  // SOV denominator: brand mention rate + sum of all competitor mention rates
  const compCurrentRates = allCompetitors.map(comp => {
    const snaps = currentSnaps.filter(s => s.competitorId === comp.id);
    return avg_of(snaps.map(s => s.mentionRate)) ?? 0;
  });
  const totalEntityRate = brandRate + compCurrentRates.reduce((s, r) => s + r, 0);

  return allCompetitors
    .map((comp, i) => {
      const cSnaps = currentSnaps.filter(s => s.competitorId === comp.id);
      const pSnaps = prevSnaps.filter(s => s.competitorId === comp.id);

      const mentionRate = compCurrentRates[i];
      const prevMentionRate = avg_of(pSnaps.map(s => s.mentionRate));
      const recRate = avg_of(cSnaps.map(s => s.recommendationRate)) ?? 0;
      const avgRank = avg_of(cSnaps.map(s => s.avgRank));
      const sov = totalEntityRate > 0 ? mentionRate / totalEntityRate : 0;
      const prevSov = avg_of(pSnaps.map(s => s.shareOfVoice));
      const delta = prevMentionRate != null ? mentionRate - prevMentionRate : null;
      const promptsTotal = cSnaps[0]?.promptsTotal ?? 40;

      return {
        id: comp.id,
        name: comp.name,
        domain: comp.websiteUrl ?? null,
        mentionRate,
        recommendationRate: recRate,
        avgRank,
        shareOfVoice: sov,
        mentionRateDelta: delta,
        sovDelta: prevSov != null ? sov - prevSov : null,
        promptsMentioned: Math.round(mentionRate * promptsTotal),
        promptsTotal,
        trend: (delta == null ? "flat" : delta > 0.01 ? "up" : delta < -0.01 ? "down" : "flat") as "flat" | "up" | "down",
      };
    })
    .sort((a, b) => b.mentionRate - a.mentionRate);
}

export async function getShareOfVoice(filter: AnalyticsFilter): Promise<SovResult> {
  const { dateFrom, dateTo } = filter.dateFrom && filter.dateTo
    ? { dateFrom: filter.dateFrom, dateTo: filter.dateTo }
    : defaultDateRange(30);

  const allCompetitors = await db.select().from(competitors)
    .where(and(eq(competitors.brandId, filter.brandId), eq(competitors.active, true)));

  if (allCompetitors.length === 0) {
    return {
      brandSov: 1,
      totalMentionRate: 0,
      competitorSovs: [],
      warning: "No competitors tracked. Add competitors to see SOV distribution.",
    };
  }

  const [brandRate, compSnaps] = await Promise.all([
    getBrandMentionRate(filter.brandId, dateFrom, dateTo),
    db.select().from(competitorSnapshots).where(and(
      eq(competitorSnapshots.brandId, filter.brandId),
      gte(competitorSnapshots.date, dateFrom),
      lte(competitorSnapshots.date, dateTo),
    )),
  ]);

  const compMentionRates = allCompetitors.map(comp => ({
    comp,
    rate: avg_of(compSnaps.filter(s => s.competitorId === comp.id).map(s => s.mentionRate)) ?? 0,
  }));

  // totalEntityRate: sum of all mention rates (brand + competitors).
  // SOV_entity = entity_rate / totalEntityRate. All SOVs sum to 1.
  const totalEntityRate = brandRate + compMentionRates.reduce((s, c) => s + c.rate, 0);

  if (totalEntityRate === 0) {
    return { brandSov: 0, totalMentionRate: 0, competitorSovs: [], warning: null };
  }

  return {
    brandSov: brandRate / totalEntityRate,
    totalMentionRate: totalEntityRate,
    competitorSovs: compMentionRates.map(({ comp, rate }) => ({
      id: comp.id,
      name: comp.name,
      sov: rate / totalEntityRate,
      mentionRate: rate,
    })),
    warning: null,
  };
}
