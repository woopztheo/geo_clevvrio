/**
 * Gap generation from source_appearances and source_entities.
 *
 * A "gap" = a source domain where competitors appear significantly more
 * than the brand, or where the brand is entirely absent.
 *
 * This is designed to run after every evaluation batch completes.
 */

import { db } from "@/lib/db";
import {
  sourceEntities, sourceAppearances, gapRecords, competitors, brands,
} from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export interface GapRow {
  domain: string;
  url: string | null;
  sourceType: string;
  gapType: string;
  opportunityScore: number;
  competitorCount: number;
  brandCount: number;
  competitorsPresent: string[];
  affectedPrompts: string[];
  priority: "critical" | "high" | "medium" | "low";
}

function scoreToPriority(score: number): "critical" | "high" | "medium" | "low" {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

function gapTypeFromSourceType(sourceType: string): string {
  if (sourceType === "ugc_community") return "ugc_gap";
  if (sourceType === "marketplace_directory") return "directory_gap";
  if (sourceType === "review_site") return "review_gap";
  if (sourceType === "news_media") return "news_gap";
  if (sourceType === "reference_wiki") return "wiki_gap";
  if (sourceType === "competitor_domain") return "competitor_gap";
  return "source_gap";
}

export async function computeGapRecords(brandId: string): Promise<GapRow[]> {
  const [brand] = await db.select({ id: brands.id, organizationId: brands.organizationId })
    .from(brands).where(eq(brands.id, brandId)).limit(1);
  if (!brand) return [];

  // Get all source entities for this brand where competitor appearances > 0
  const entities = await db.select().from(sourceEntities)
    .where(and(
      eq(sourceEntities.brandId, brandId),
      sql`${sourceEntities.competitorAppearanceCount} > 0`,
    ));

  if (entities.length === 0) return [];

  // For each entity where competitor >> brand, get the specific competitors present
  const gaps: GapRow[] = [];

  for (const entity of entities) {
    const compCount = entity.competitorAppearanceCount;
    const brandCount = entity.brandAppearanceCount;

    // Only a gap if competitor appearances significantly exceed brand appearances
    if (compCount <= brandCount) continue;

    // opportunity_score: 0-100, weighted toward domains with many competitor appearances
    // and low brand presence
    const ratio = compCount / Math.max(1, brandCount);
    const opportunityScore = Math.min(100, Math.round(
      (ratio / (ratio + 1)) * 60 +          // ratio contribution (0-60)
      Math.min(compCount / 10, 1) * 25 +     // volume contribution (0-25)
      (brandCount === 0 ? 15 : 0)            // brand completely absent bonus
    ));

    if (opportunityScore < 10) continue;

    // Find which competitors appeared at this domain
    const appearances = await db.select({
      competitorName: sourceAppearances.competitorName,
      promptRunId: sourceAppearances.promptRunId,
    })
      .from(sourceAppearances)
      .where(and(
        eq(sourceAppearances.brandId, brandId),
        eq(sourceAppearances.domain, entity.domain),
        sql`${sourceAppearances.competitorName} IS NOT NULL`,
      ))
      .limit(200);

    const competitorsPresent = [...new Set(
      appearances.map(a => a.competitorName).filter(Boolean) as string[]
    )];
    const affectedPrompts = [...new Set(appearances.map(a => a.promptRunId))];

    gaps.push({
      domain: entity.domain,
      url: null,
      sourceType: entity.sourceType,
      gapType: gapTypeFromSourceType(entity.sourceType),
      opportunityScore,
      competitorCount: compCount,
      brandCount,
      competitorsPresent,
      affectedPrompts: affectedPrompts.slice(0, 20),
      priority: scoreToPriority(opportunityScore),
    });
  }

  return gaps.sort((a, b) => b.opportunityScore - a.opportunityScore);
}

export async function upsertGapRecords(brandId: string): Promise<number> {
  const [brand] = await db.select({ organizationId: brands.organizationId })
    .from(brands).where(eq(brands.id, brandId)).limit(1);
  if (!brand) return 0;

  const gaps = await computeGapRecords(brandId);
  if (gaps.length === 0) return 0;

  let upserted = 0;
  for (const gap of gaps) {
    await db.insert(gapRecords).values({
      brandId,
      organizationId: brand.organizationId,
      gapType: gap.gapType,
      domain: gap.domain,
      url: gap.url,
      sourceType: gap.sourceType,
      opportunityScore: gap.opportunityScore,
      competitorCount: gap.competitorCount,
      brandCount: gap.brandCount,
      affectedPromptsJson: gap.affectedPrompts,
      competitorsJson: gap.competitorsPresent,
      priority: gap.priority,
      status: "open",
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: [gapRecords.brandId, gapRecords.domain],
      set: {
        opportunityScore: gap.opportunityScore,
        competitorCount: gap.competitorCount,
        brandCount: gap.brandCount,
        competitorsJson: gap.competitorsPresent,
        affectedPromptsJson: gap.affectedPrompts,
        priority: gap.priority,
        gapType: gap.gapType,
        updatedAt: new Date(),
      },
    });
    upserted++;
  }

  return upserted;
}
