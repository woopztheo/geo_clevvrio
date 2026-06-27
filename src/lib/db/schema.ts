import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  real,
  jsonb,
  pgEnum,
  uuid,
  varchar,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ─── Enums ─────────────────────────────────────────────────────────────────

export const userRoleEnum = pgEnum("user_role", ["owner", "admin", "member", "viewer"]);

export const planEnum = pgEnum("plan", ["starter", "growth", "agency", "enterprise"]);

export const promptIntentEnum = pgEnum("prompt_intent", [
  "discovery",
  "category",
  "problem_based",
  "comparison",
  "alternatives",
  "brand_specific",
  "feature_specific",
  "product_recommendation",
  "pricing_value",
  "integration",
  "local_market",
  "buyer_intent",
]);

export const promptCreatedByEnum = pgEnum("prompt_created_by", ["ai", "user", "import"]);

export const scheduleFrequencyEnum = pgEnum("schedule_frequency", [
  "daily",
  "weekly",
  "monthly",
  "custom",
]);

export const sentimentEnum = pgEnum("sentiment", [
  "positive",
  "neutral",
  "mixed",
  "negative",
]);

export const claimStatusEnum = pgEnum("claim_status", [
  "verified",
  "unsupported",
  "likely_incorrect",
  "unknown",
]);

export const recommendationTypeEnum = pgEnum("recommendation_type", [
  "comparison_page",
  "product_page_improvement",
  "pricing_clarity",
  "integration_page",
  "use_case_page",
  "localized_content",
  "faq_schema",
  "review_presence",
  "best_x_for_y_content",
  "incorrect_info_fix",
  "docs_update",
  "structured_data",
  "citation_opportunity",
]);

export const recommendationStatusEnum = pgEnum("recommendation_status", [
  "pending",
  "in_progress",
  "done",
  "dismissed",
]);

export const recommendationPriorityEnum = pgEnum("recommendation_priority", [
  "critical",
  "high",
  "medium",
  "low",
]);

export const promptRunStatusEnum = pgEnum("prompt_run_status", [
  "pending",
  "running",
  "completed",
  "failed",
]);

export const aiProviderKeyEnum = pgEnum("ai_provider_key", [
  "mock",
  "openai",
  "anthropic",
  "gemini",
  "perplexity",
  "xai",
  "meta",
]);

export const reportFrequencyEnum = pgEnum("report_frequency", [
  "daily",
  "weekly",
  "monthly",
]);

// ─── Users ─────────────────────────────────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  supabaseUserId: uuid("supabase_user_id").unique().notNull(),
  email: varchar("email", { length: 255 }).unique().notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Organizations ──────────────────────────────────────────────────────────

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }).unique().notNull(),
  billingCustomerId: text("billing_customer_id"),
  plan: planEnum("plan").default("starter").notNull(),
  promptRunsLimit: integer("prompt_runs_limit").default(500).notNull(),
  brandsLimit: integer("brands_limit").default(1).notNull(),
  competitorsLimit: integer("competitors_limit").default(5).notNull(),
  seatsLimit: integer("seats_limit").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Organization Members ───────────────────────────────────────────────────

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
    role: userRoleEnum("role").default("member").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("org_member_unique").on(t.organizationId, t.userId),
    index("org_member_org_idx").on(t.organizationId),
    index("org_member_user_idx").on(t.userId),
  ]
);

// ─── Brands ─────────────────────────────────────────────────────────────────

export const brands = pgTable(
  "brands",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    websiteUrl: text("website_url").notNull(),
    description: text("description"),
    primaryCategory: varchar("primary_category", { length: 255 }),
    defaultLanguage: varchar("default_language", { length: 10 }).default("en").notNull(),
    defaultLocation: varchar("default_location", { length: 100 }),
    active: boolean("active").default(true).notNull(),
    lastRunSummary: text("last_run_summary"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("brands_org_idx").on(t.organizationId)]
);

// ─── Brand Profiles ─────────────────────────────────────────────────────────

export const brandProfiles = pgTable("brand_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).unique().notNull(),
  crawlSummary: text("crawl_summary"),
  productsJson: jsonb("products_json").$type<Record<string, unknown>[]>(),
  featuresJson: jsonb("features_json").$type<string[]>(),
  personasJson: jsonb("personas_json").$type<string[]>(),
  positioningJson: jsonb("positioning_json").$type<Record<string, unknown>>(),
  verifiedClaimsJson: jsonb("verified_claims_json").$type<string[]>(),
  crawlStatus: text("crawl_status").default("pending"),
  crawlError: text("crawl_error"),
  lastCrawledAt: timestamp("last_crawled_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Locations ──────────────────────────────────────────────────────────────

export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  countryCode: varchar("country_code", { length: 4 }).notNull(),
  region: varchar("region", { length: 255 }),
  city: varchar("city", { length: 255 }),
  locale: varchar("locale", { length: 20 }),
  timezone: varchar("timezone", { length: 100 }),
});

// ─── Languages ──────────────────────────────────────────────────────────────

export const languages = pgTable("languages", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  code: varchar("code", { length: 10 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  enabled: boolean("enabled").default(true).notNull(),
});

// ─── Competitors ─────────────────────────────────────────────────────────────

export const competitors = pgTable(
  "competitors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    websiteUrl: text("website_url"),
    description: text("description"),
    category: varchar("category", { length: 255 }),
    knownStrengths: jsonb("known_strengths").$type<string[]>(),
    knownWeaknesses: jsonb("known_weaknesses").$type<string[]>(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("competitors_brand_idx").on(t.brandId)]
);

// ─── Products ────────────────────────────────────────────────────────────────

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    url: text("url"),
    description: text("description"),
    category: varchar("category", { length: 255 }),
    featuresJson: jsonb("features_json").$type<string[]>(),
    targetPersonasJson: jsonb("target_personas_json").$type<string[]>(),
    priceRange: varchar("price_range", { length: 100 }),
    integrationsJson: jsonb("integrations_json").$type<string[]>(),
    active: boolean("active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("products_brand_idx").on(t.brandId)]
);

// ─── Prompt Groups ───────────────────────────────────────────────────────────

export const promptGroups = pgTable("prompt_groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  priority: integer("priority").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Prompts ─────────────────────────────────────────────────────────────────

export const prompts = pgTable(
  "prompts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    promptGroupId: uuid("prompt_group_id").references(() => promptGroups.id, { onDelete: "set null" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    text: text("text").notNull(),
    languageCode: varchar("language_code", { length: 10 }).default("en").notNull(),
    locationId: uuid("location_id").references(() => locations.id, { onDelete: "set null" }),
    persona: varchar("persona", { length: 255 }),
    intentType: promptIntentEnum("intent_type"),
    priority: integer("priority").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
    createdBy: promptCreatedByEnum("created_by").default("ai").notNull(),
    scheduleFrequency: scheduleFrequencyEnum("schedule_frequency").default("weekly").notNull(),
    sampleCount: integer("sample_count").default(1).notNull(),
    brandAgnostic: boolean("brand_agnostic").default(true).notNull(),
    funnelStage: varchar("funnel_stage", { length: 50 }),
    googleSearchStyle: boolean("google_search_style").default(false).notNull(),
    commercialIntent: integer("commercial_intent").default(3),
    nextRunAt: timestamp("next_run_at"),
    lastRunAt: timestamp("last_run_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("prompts_brand_idx").on(t.brandId),
    index("prompts_next_run_idx").on(t.nextRunAt),
    index("prompts_group_idx").on(t.promptGroupId),
  ]
);

// ─── AI Providers ─────────────────────────────────────────────────────────────

export const aiProviders = pgTable("ai_providers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull(),
  providerKey: aiProviderKeyEnum("provider_key").unique().notNull(),
  active: boolean("active").default(true).notNull(),
  defaultModel: varchar("default_model", { length: 100 }),
  rateLimit: integer("rate_limit").default(60),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Prompt Runs ──────────────────────────────────────────────────────────────

export const promptRuns = pgTable(
  "prompt_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "cascade" }).notNull(),
    providerId: uuid("provider_id").references(() => aiProviders.id).notNull(),
    model: varchar("model", { length: 100 }),
    batchId: uuid("batch_id").references(() => evaluationBatches.id, { onDelete: "set null" }),
    sampleIndex: integer("sample_index").default(0).notNull(),
    sampleNumber: integer("sample_number").default(0),
    rawPromptSent: text("raw_prompt_sent"),
    runStartedAt: timestamp("run_started_at"),
    runCompletedAt: timestamp("run_completed_at"),
    latencyMs: integer("latency_ms"),
    inputTokens: integer("input_tokens").default(0),
    outputTokens: integer("output_tokens").default(0),
    estimatedCost: real("estimated_cost").default(0),
    executionCountry: varchar("execution_country", { length: 4 }),
    language: varchar("language", { length: 10 }).default("no"),
    geoProvider: varchar("geo_provider", { length: 50 }),
    status: promptRunStatusEnum("status").default("pending").notNull(),
    rawAnswer: text("raw_answer"),
    normalizedAnswer: text("normalized_answer"),
    errorMessage: text("error_message"),
    tokenUsageJson: jsonb("token_usage_json").$type<{ prompt: number; completion: number; total: number }>(),
    costUsd: real("cost_usd"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("prompt_runs_prompt_idx").on(t.promptId),
    index("prompt_runs_status_idx").on(t.status),
    index("prompt_runs_created_idx").on(t.createdAt),
  ]
);

// ─── Answer Analyses ──────────────────────────────────────────────────────────

export const answerAnalyses = pgTable(
  "answer_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    promptRunId: uuid("prompt_run_id").references(() => promptRuns.id, { onDelete: "cascade" }).unique().notNull(),
    brandMentioned: boolean("brand_mentioned").default(false).notNull(),
    brandMentionCount: integer("brand_mention_count").default(0),
    brandRank: integer("brand_rank"),
    brandPositionType: varchar("brand_position_type", { length: 20 }).default("absent"),
    brandRecommended: boolean("brand_recommended").default(false).notNull(),
    recommendationStrength: real("recommendation_strength"),
    sentiment: sentimentEnum("sentiment"),
    confidenceScore: real("confidence_score"),
    mentionedBrandsJson: jsonb("mentioned_brands_json").$type<string[]>(),
    competitorsMentionedJson: jsonb("competitors_mentioned_json").$type<string[]>(),
    citationsJson: jsonb("citations_json").$type<{ url: string; title?: string }[]>(),
    sourceDomainsJson: jsonb("source_domains_json").$type<string[]>(),
    claimsJson: jsonb("claims_json").$type<{ text: string; status: string }[]>(),
    extractedClaimsJson: jsonb("extracted_claims_json").$type<string[]>().default([]),
    extractedFeaturesJson: jsonb("extracted_features_json").$type<string[]>().default([]),
    extractedLocationsJson: jsonb("extracted_locations_json").$type<string[]>().default([]),
    inaccuraciesJson: jsonb("inaccuracies_json").$type<string[]>(),
    featureAssociationsJson: jsonb("feature_associations_json").$type<string[]>(),
    mentionStrength: varchar("mention_strength", { length: 20 }),
    answerType: varchar("answer_type", { length: 50 }),
    buyingAdvice: boolean("buying_advice").default(false),
    buyingIntentDetected: boolean("buying_intent_detected").default(false),
    competitorRanksJson: jsonb("competitor_ranks_json").$type<Record<string, number>>(),
    featuresBrandJson: jsonb("features_brand_json").$type<string[]>(),
    featuresCompetitorsJson: jsonb("features_competitors_json").$type<Record<string, string[]>>(),
    parsedAt: timestamp("parsed_at").defaultNow().notNull(),
  },
  (t) => [index("analyses_run_idx").on(t.promptRunId)]
);

// ─── Visibility Snapshots ─────────────────────────────────────────────────────

export const visibilitySnapshots = pgTable(
  "visibility_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    date: timestamp("date").notNull(),
    platform: aiProviderKeyEnum("platform"),
    languageCode: varchar("language_code", { length: 10 }),
    locationId: uuid("location_id").references(() => locations.id, { onDelete: "set null" }),
    aiVisibilityScore: real("ai_visibility_score"),
    shareOfVoice: real("share_of_voice"),
    mentionRate: real("mention_rate"),
    averageRank: real("average_rank"),
    recommendationRate: real("recommendation_rate"),
    sentimentScore: real("sentiment_score"),
    promptsRun: integer("prompts_run").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("snapshots_brand_idx").on(t.brandId),
    index("snapshots_date_idx").on(t.date),
  ]
);

// ─── Recommendations ──────────────────────────────────────────────────────────

export const recommendations = pgTable(
  "recommendations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    recommendationType: recommendationTypeEnum("recommendation_type").notNull(),
    priority: recommendationPriorityEnum("priority").default("medium").notNull(),
    expectedImpact: text("expected_impact"),
    evidenceJson: jsonb("evidence_json").$type<string[]>(),
    affectedPromptsJson: jsonb("affected_prompts_json").$type<string[]>(),
    competitorsJson: jsonb("competitors_json").$type<string[]>(),
    contentBrief: text("content_brief"),
    status: recommendationStatusEnum("status").default("pending").notNull(),
    ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("recommendations_brand_idx").on(t.brandId)]
);

// ─── Reports ──────────────────────────────────────────────────────────────────

export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
  brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
  reportType: text("report_type").default("executive_summary").notNull(),
  frequency: reportFrequencyEnum("frequency").default("weekly").notNull(),
  recipientsJson: jsonb("recipients_json").$type<string[]>().notNull(),
  lastSentAt: timestamp("last_sent_at"),
  nextSendAt: timestamp("next_send_at"),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── Audit Logs ───────────────────────────────────────────────────────────────

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    action: varchar("action", { length: 255 }).notNull(),
    entityType: varchar("entity_type", { length: 100 }),
    entityId: uuid("entity_id"),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("audit_org_idx").on(t.organizationId),
    index("audit_created_idx").on(t.createdAt),
  ]
);

// ─── Usage Tracking ───────────────────────────────────────────────────────────

export const usageRecords = pgTable(
  "usage_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    periodStart: timestamp("period_start").notNull(),
    periodEnd: timestamp("period_end").notNull(),
    promptRunsUsed: integer("prompt_runs_used").default(0).notNull(),
    costUsd: real("cost_usd").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("usage_org_idx").on(t.organizationId)]
);

// ─── Evaluation Batches ───────────────────────────────────────────────────────

export const evaluationBatches = pgTable(
  "evaluation_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    status: varchar("status", { length: 50 }).default("running").notNull(),
    totalPlanned: integer("total_planned").default(0).notNull(),
    completedCount: integer("completed_count").default(0).notNull(),
    failedCount: integer("failed_count").default(0).notNull(),
    samplesPerModel: integer("samples_per_model").default(3).notNull(),
    modelsJson: jsonb("models_json").$type<{ key: string; name: string; modelId: string }[]>(),
    startedAt: timestamp("started_at").defaultNow().notNull(),
    completedAt: timestamp("completed_at"),
    summary: text("summary"),
    overallMentionRate: real("overall_mention_rate"),
    overallRecommendationRate: real("overall_recommendation_rate"),
    overallAvgRank: real("overall_avg_rank"),
    shareOfAiVoice: real("share_of_ai_voice"),
    runType: varchar("run_type", { length: 50 }).default("manual"),
    locationCount: integer("location_count").default(1),
    totalCost: real("total_cost").default(0),
    errorSummary: text("error_summary"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("batches_brand_idx").on(t.brandId)]
);

// ─── Prompt Model Aggregates ──────────────────────────────────────────────────

export const promptModelAggregates = pgTable(
  "prompt_model_aggregates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id").references(() => evaluationBatches.id, { onDelete: "cascade" }).notNull(),
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "cascade" }).notNull(),
    providerKey: varchar("provider_key", { length: 50 }).notNull(),
    modelId: varchar("model_id", { length: 100 }).notNull(),
    samplesRun: integer("samples_run").default(0).notNull(),
    mentionRate: real("mention_rate"),
    recommendationRate: real("recommendation_rate"),
    avgRank: real("avg_rank"),
    medianRank: real("median_rank"),
    bestRank: integer("best_rank"),
    worstRank: integer("worst_rank"),
    rankVariance: real("rank_variance"),
    sentimentDistJson: jsonb("sentiment_dist_json").$type<Record<string, number>>(),
    competitorMentionCountsJson: jsonb("competitor_mention_counts_json").$type<Record<string, number>>(),
    stabilityScore: real("stability_score"),
    confidenceScore: real("confidence_score"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("pma_batch_idx").on(t.batchId),
    index("pma_prompt_idx").on(t.promptId),
    uniqueIndex("pma_batch_prompt_provider_unique").on(t.batchId, t.promptId, t.providerKey),
  ]
);

// ─── Batch Insights ───────────────────────────────────────────────────────────

export const batchInsights = pgTable(
  "batch_insights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id").references(() => evaluationBatches.id, { onDelete: "cascade" }).notNull(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    insightType: varchar("insight_type", { length: 100 }).notNull(),
    severity: varchar("severity", { length: 20 }).default("medium").notNull(),
    title: text("title").notNull(),
    explanation: text("explanation").notNull(),
    evidenceJson: jsonb("evidence_json"),
    recommendedAction: text("recommended_action"),
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("insights_batch_idx").on(t.batchId)]
);

// ─── Source Entities ──────────────────────────────────────────────────────────

export const sourceEntities = pgTable(
  "source_entities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    domain: varchar("domain", { length: 255 }).notNull(),
    title: varchar("title", { length: 500 }),
    sourceType: varchar("source_type", { length: 50 }).default("unknown").notNull(),
    appearanceCount: integer("appearance_count").default(0).notNull(),
    brandAppearanceCount: integer("brand_appearance_count").default(0).notNull(),
    competitorAppearanceCount: integer("competitor_appearance_count").default(0).notNull(),
    isOwnDomain: boolean("is_own_domain").default(false).notNull(),
    firstSeenAt: timestamp("first_seen_at").defaultNow().notNull(),
    lastSeenAt: timestamp("last_seen_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("source_entities_brand_idx").on(t.brandId),
    uniqueIndex("source_entities_brand_domain").on(t.brandId, t.domain),
  ]
);

// ─── Source Appearances ───────────────────────────────────────────────────────

export const sourceAppearances = pgTable(
  "source_appearances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    promptRunId: uuid("prompt_run_id").references(() => promptRuns.id, { onDelete: "cascade" }).notNull(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    domainId: uuid("domain_id").references(() => domains.id, { onDelete: "set null" }),
    urlId: uuid("url_id").references(() => urls.id, { onDelete: "set null" }),
    domain: varchar("domain", { length: 255 }).notNull(),
    url: text("url"),
    title: varchar("title", { length: 500 }),
    sourceType: varchar("source_type", { length: 50 }),
    sourceConfidence: varchar("source_confidence", { length: 30 }).default("explicit_citation"),
    appearanceType: varchar("appearance_type", { length: 20 }).default("citation"),
    position: integer("position"),
    forBrand: boolean("for_brand").default(false),
    competitorName: varchar("competitor_name", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("source_appearances_run_idx").on(t.promptRunId),
    index("source_appearances_brand_idx").on(t.brandId),
    index("source_appearances_domain_idx").on(t.domain),
  ]
);

// ─── Competitor Candidates ────────────────────────────────────────────────────

export const competitorCandidates = pgTable(
  "competitor_candidates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    domain: varchar("domain", { length: 255 }),
    discoveredFrom: varchar("discovered_from", { length: 100 }).default("ai_answer").notNull(),
    firstPromptText: text("first_prompt_text"),
    appearanceCount: integer("appearance_count").default(1).notNull(),
    status: varchar("status", { length: 20 }).default("pending").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("candidates_brand_idx").on(t.brandId),
    uniqueIndex("candidates_brand_name").on(t.brandId, t.name),
  ]
);

// ─── Visibility Events ────────────────────────────────────────────────────────

export const visibilityEvents = pgTable(
  "visibility_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    eventType: varchar("event_type", { length: 100 }).notNull(),
    severity: varchar("severity", { length: 20 }).default("info").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    evidenceJson: jsonb("evidence_json").$type<Record<string, unknown>>(),
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "set null" }),
    competitorId: uuid("competitor_id").references(() => competitors.id, { onDelete: "set null" }),
    sourceDomain: varchar("source_domain", { length: 255 }),
    batchId: uuid("batch_id").references(() => evaluationBatches.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("events_brand_idx").on(t.brandId),
    index("events_created_idx").on(t.createdAt),
  ]
);

// ─── Competitor Snapshots ─────────────────────────────────────────────────────

export const competitorSnapshots = pgTable(
  "competitor_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    competitorId: uuid("competitor_id").references(() => competitors.id, { onDelete: "cascade" }).notNull(),
    date: timestamp("date").notNull(),
    mentionRate: real("mention_rate").notNull().default(0),
    shareOfVoice: real("share_of_voice").notNull().default(0),
    avgRank: real("avg_rank"),
    recommendationRate: real("recommendation_rate").notNull().default(0),
    promptsMentioned: integer("prompts_mentioned").notNull().default(0),
    promptsTotal: integer("prompts_total").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("comp_snap_brand_idx").on(t.brandId),
    index("comp_snap_competitor_idx").on(t.competitorId),
    index("comp_snap_date_idx").on(t.date),
  ]
);

// ─── Gap Records ──────────────────────────────────────────────────────────────

export const gapRecords = pgTable(
  "gap_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    gapType: varchar("gap_type", { length: 50 }).notNull(),
    domain: varchar("domain", { length: 255 }).notNull(),
    url: text("url"),
    sourceType: varchar("source_type", { length: 50 }),
    opportunityScore: real("opportunity_score").notNull().default(0),
    competitorCount: integer("competitor_count").notNull().default(0),
    brandCount: integer("brand_count").notNull().default(0),
    affectedPromptsJson: jsonb("affected_prompts_json").$type<string[]>().notNull().default([]),
    competitorsJson: jsonb("competitors_json").$type<string[]>().notNull().default([]),
    priority: varchar("priority", { length: 20 }).notNull().default("medium"),
    status: varchar("status", { length: 20 }).notNull().default("open"),
    affectedDomainId: uuid("affected_domain_id").references(() => domains.id, { onDelete: "set null" }),
    affectedUrlId: uuid("affected_url_id"),
    evidenceRunSampleIdsJson: jsonb("evidence_run_sample_ids_json").$type<string[]>().default([]),
    modelIdsJson: jsonb("model_ids_json").$type<string[]>().default([]),
    locationIdsJson: jsonb("location_ids_json").$type<string[]>().default([]),
    ourStatus: varchar("our_status", { length: 30 }).default("absent"),
    competitorStatus: varchar("competitor_status", { length: 30 }).default("dominant"),
    trend: varchar("trend", { length: 20 }).default("stable"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("gap_brand_idx").on(t.brandId),
    uniqueIndex("gap_brand_domain_url").on(t.brandId, t.domain),
  ]
);

// ─── Google AI Scans ─────────────────────────────────────────────────────────

export const googleAiScans = pgTable(
  "google_ai_scans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "set null" }),
    query: text("query").notNull(),
    countryCode: varchar("country_code", { length: 4 }).notNull().default("us"),
    languageCode: varchar("language_code", { length: 10 }).notNull().default("en"),
    hasAiOverview: boolean("has_ai_overview").notNull().default(false),
    aiOverviewText: text("ai_overview_text"),
    aiOverviewCitedDomains: jsonb("ai_overview_cited_domains").$type<{ url: string; domain: string; title?: string }[]>().notNull().default([]),
    brandInAiOverview: boolean("brand_in_ai_overview").notNull().default(false),
    brandOrganicPosition: integer("brand_organic_position"),
    organicResults: jsonb("organic_results").$type<{ position: number; url: string; domain: string; title: string; snippet: string }[]>().notNull().default([]),
    competitorAppearances: jsonb("competitor_appearances").$type<{ domain: string; position: number }[]>().notNull().default([]),
    scannedAt: timestamp("scanned_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("gai_brand_idx").on(t.brandId),
    index("gai_brand_query_idx").on(t.brandId, t.query),
    index("gai_scanned_at_idx").on(t.brandId, t.scannedAt),
  ]
);

// ─── Competitor Mentions ──────────────────────────────────────────────────────

export const competitorMentions = pgTable(
  "competitor_mentions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    analysisId: uuid("analysis_id").references(() => answerAnalyses.id, { onDelete: "cascade" }).notNull(),
    promptRunId: uuid("prompt_run_id").references(() => promptRuns.id, { onDelete: "cascade" }).notNull(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    competitorId: uuid("competitor_id").references(() => competitors.id, { onDelete: "set null" }),
    competitorName: varchar("competitor_name", { length: 255 }).notNull(),
    domain: varchar("domain", { length: 255 }),
    mentionCount: integer("mention_count").default(1).notNull(),
    rank: integer("rank"),
    recommended: boolean("recommended").default(false).notNull(),
    recommendationStrength: real("recommendation_strength"),
    sentimentScore: real("sentiment_score"),
    sentimentLabel: varchar("sentiment_label", { length: 20 }).default("neutral"),
    positionType: varchar("position_type", { length: 50 }).default("listed"),
    reasonMentioned: text("reason_mentioned"),
    claimsJson: jsonb("claims_json").$type<string[]>().default([]),
    featuresJson: jsonb("features_json").$type<string[]>().default([]),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("comp_ment_analysis_idx").on(t.analysisId),
    index("comp_ment_brand_idx").on(t.brandId),
    index("comp_ment_competitor_idx").on(t.competitorId),
  ]
);

// ─── Prompt Snapshots ─────────────────────────────────────────────────────────

export const promptSnapshots = pgTable(
  "prompt_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "cascade" }).notNull(),
    batchId: uuid("batch_id").references(() => evaluationBatches.id, { onDelete: "set null" }),
    date: timestamp("date").notNull(),
    mentionRate: real("mention_rate").default(0).notNull(),
    recommendationRate: real("recommendation_rate").default(0).notNull(),
    avgRank: real("avg_rank"),
    bestRank: integer("best_rank"),
    worstRank: integer("worst_rank"),
    stabilityScore: real("stability_score").default(0).notNull(),
    samplesRun: integer("samples_run").default(0).notNull(),
    sov: real("sov").default(0).notNull(),
    topCompetitor: varchar("top_competitor", { length: 255 }),
    sentimentScore: real("sentiment_score"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("prompt_snap_brand_idx").on(t.brandId),
    index("prompt_snap_prompt_idx").on(t.promptId),
    index("prompt_snap_date_idx").on(t.date),
  ]
);

// ─── Model Snapshots ──────────────────────────────────────────────────────────

export const modelSnapshots = pgTable(
  "model_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    providerKey: varchar("provider_key", { length: 50 }).notNull(),
    modelId: varchar("model_id", { length: 100 }).notNull(),
    date: timestamp("date").notNull(),
    mentionRate: real("mention_rate").default(0).notNull(),
    recommendationRate: real("recommendation_rate").default(0).notNull(),
    avgRank: real("avg_rank"),
    stabilityScore: real("stability_score").default(0).notNull(),
    samplesRun: integer("samples_run").default(0).notNull(),
    sov: real("sov").default(0).notNull(),
    sentimentScore: real("sentiment_score"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("model_snap_brand_idx").on(t.brandId),
    index("model_snap_date_idx").on(t.date),
  ]
);

// ─── Location Snapshots ───────────────────────────────────────────────────────

export const locationSnapshots = pgTable(
  "location_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    countryCode: varchar("country_code", { length: 4 }).notNull(),
    date: timestamp("date").notNull(),
    mentionRate: real("mention_rate").default(0).notNull(),
    recommendationRate: real("recommendation_rate").default(0).notNull(),
    avgRank: real("avg_rank"),
    sov: real("sov").default(0).notNull(),
    aioPresenceRate: real("aio_presence_rate"),
    aioMentionRate: real("aio_mention_rate"),
    samplesRun: integer("samples_run").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("loc_snap_brand_idx").on(t.brandId),
    index("loc_snap_date_idx").on(t.date),
  ]
);

// ─── Trend Events ─────────────────────────────────────────────────────────────

export const trendEvents = pgTable(
  "trend_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    eventType: varchar("event_type", { length: 100 }).notNull(),
    severity: varchar("severity", { length: 20 }).default("info").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    entityType: varchar("entity_type", { length: 50 }),
    entityId: uuid("entity_id"),
    entityName: varchar("entity_name", { length: 255 }),
    metricName: varchar("metric_name", { length: 100 }),
    prevValue: real("prev_value"),
    currValue: real("curr_value"),
    delta: real("delta"),
    promptId: uuid("prompt_id").references(() => prompts.id, { onDelete: "set null" }),
    competitorId: uuid("competitor_id").references(() => competitors.id, { onDelete: "set null" }),
    sourceDomain: varchar("source_domain", { length: 255 }),
    batchId: uuid("batch_id").references(() => evaluationBatches.id, { onDelete: "set null" }),
    date: timestamp("date").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("trend_ev_brand_idx").on(t.brandId),
    index("trend_ev_date_idx").on(t.date),
    index("trend_ev_type_idx").on(t.eventType),
  ]
);

// ─── Domains ─────────────────────────────────────────────────────────────────

export const domains = pgTable(
  "domains",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    domain: varchar("domain", { length: 255 }).notNull(),
    rootDomain: varchar("root_domain", { length: 255 }),
    displayName: varchar("display_name", { length: 255 }),
    sourceCategory: varchar("source_category", { length: 60 }).default("unknown"),
    ownershipType: varchar("ownership_type", { length: 50 }).default("unknown"),
    influenceabilityType: varchar("influenceability_type", { length: 50 }).default("unknown"),
    manuallyOverriddenCategory: boolean("manually_overridden_category").default(false),
    authorityScore: real("authority_score").default(0),
    influenceScore: real("influence_score").default(0),
    riskScore: real("risk_score").default(0),
    gapScore: real("gap_score").default(0),
    firstSeenAt: timestamp("first_seen_at").defaultNow(),
    lastSeenAt: timestamp("last_seen_at").defaultNow(),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => [
    uniqueIndex("domains_org_domain_idx").on(t.organizationId, t.domain),
    index("domains_org_idx").on(t.organizationId),
  ]
);

// ─── URLs ─────────────────────────────────────────────────────────────────────

export const urls = pgTable(
  "urls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    domainId: uuid("domain_id").references(() => domains.id, { onDelete: "set null" }),
    rawUrl: text("raw_url").notNull(),
    canonicalUrl: text("canonical_url"),
    title: text("title"),
    metaDescription: text("meta_description"),
    pageType: varchar("page_type", { length: 50 }).default("other"),
    contentHash: varchar("content_hash", { length: 64 }),
    firstSeenAt: timestamp("first_seen_at").defaultNow(),
    lastSeenAt: timestamp("last_seen_at").defaultNow(),
    lastCrawledAt: timestamp("last_crawled_at"),
    crawlStatus: varchar("crawl_status", { length: 20 }).default("pending"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => [
    uniqueIndex("urls_org_raw_idx").on(t.organizationId, t.rawUrl),
    index("urls_domain_idx").on(t.domainId),
  ]
);

// ─── Claims ───────────────────────────────────────────────────────────────────

export const claims = pgTable(
  "claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, { onDelete: "cascade" }).notNull(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    subjectType: varchar("subject_type", { length: 30 }).default("tracked_brand"),
    subjectBrandId: uuid("subject_brand_id").references(() => brands.id, { onDelete: "set null" }),
    subjectCompetitorId: uuid("subject_competitor_id").references(() => competitors.id, { onDelete: "set null" }),
    runSampleId: uuid("run_sample_id").references(() => promptRuns.id, { onDelete: "set null" }),
    claimText: text("claim_text").notNull(),
    claimType: varchar("claim_type", { length: 30 }).default("other"),
    sentiment: varchar("sentiment", { length: 20 }).default("neutral"),
    supportStatus: varchar("support_status", { length: 20 }).default("unknown"),
    evidenceUrl: text("evidence_url"),
    confidence: real("confidence").default(0.5),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("claims_brand_idx").on(t.brandId),
    index("claims_run_idx").on(t.runSampleId),
  ]
);

export const sourceCrawls = pgTable(
  "source_crawls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    domainId: uuid("domain_id").references(() => domains.id, { onDelete: "set null" }),
    urlId: uuid("url_id").references(() => urls.id, { onDelete: "set null" }),
    url: text("url").notNull(),
    domain: varchar("domain", { length: 255 }).notNull(),
    crawledAt: timestamp("crawled_at").defaultNow(),
    fetchedAt: timestamp("fetched_at").defaultNow(),
    status: varchar("status", { length: 30 }).default("success"),
    httpStatus: integer("http_status"),
    redirectUrl: text("redirect_url"),
    contentType: varchar("content_type", { length: 100 }),
    wordCount: integer("word_count").default(0),
    title: text("title"),
    description: text("description"),
    h1: text("h1"),
    rawTextSnippet: text("raw_text_snippet"),
    extractedText: text("extracted_text"),
    headingsJson: jsonb("headings_json").$type<string[]>().default([]),
    schemaJson: jsonb("schema_json").$type<Record<string, unknown>>().default({}),
    schemaTypes: text("schema_types").array(),
    contentHash: varchar("content_hash", { length: 64 }),
    detectedPublishedAt: timestamp("detected_published_at"),
    detectedUpdatedAt: timestamp("detected_updated_at"),
    isRobotsBlocked: boolean("is_robots_blocked").default(false),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("source_crawls_brand_idx").on(t.brandId),
    index("source_crawls_domain_idx").on(t.domain),
  ]
);

export const sourceAnalyses = pgTable(
  "source_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    crawlId: uuid("crawl_id").references(() => sourceCrawls.id, { onDelete: "cascade" }).notNull(),
    domainId: uuid("domain_id").references(() => domains.id, { onDelete: "set null" }),
    urlId: uuid("url_id").references(() => urls.id, { onDelete: "set null" }),
    domain: varchar("domain", { length: 255 }).notNull(),
    url: text("url").notNull(),
    sourceCategory: varchar("source_category", { length: 60 }).default("unknown"),
    pageType: varchar("page_type", { length: 50 }).default("generic"),
    ownershipType: varchar("ownership_type", { length: 50 }).default("third_party"),
    brandMentioned: boolean("brand_mentioned").default(false),
    brandsMentionedJson: jsonb("brands_mentioned_json").$type<string[]>().default([]),
    competitorNamesMentioned: text("competitor_names_mentioned").array().default([]),
    competitorsMentionedJson: jsonb("competitors_mentioned_json").$type<string[]>().default([]),
    sentimentTowardBrand: varchar("sentiment_toward_brand", { length: 20 }).default("neutral"),
    sentimentTowardCompetitorsJson: jsonb("sentiment_toward_competitors_json").$type<Record<string, string>>().default({}),
    claimsJson: jsonb("claims_json").$type<string[]>().default([]),
    featuresMentionedJson: jsonb("features_mentioned_json").$type<string[]>().default([]),
    servicesMentionedJson: jsonb("services_mentioned_json").$type<string[]>().default([]),
    locationsMentionedJson: jsonb("locations_mentioned_json").$type<string[]>().default([]),
    pricingSignalsJson: jsonb("pricing_signals_json").$type<string[]>().default([]),
    recommendationLanguageJson: jsonb("recommendation_language_json").$type<string[]>().default([]),
    authorityScore: real("authority_score").default(0),
    influenceScore: real("influence_score").default(0),
    strengthScore: real("strength_score").default(0),
    riskScore: real("risk_score").default(0),
    gapScore: real("gap_score").default(0),
    freshnessScore: real("freshness_score").default(0),
    relevanceScore: real("relevance_score").default(0),
    actionabilityScore: integer("actionability_score").default(0),
    influenceContribution: real("influence_contribution").default(0),
    keyTopics: text("key_topics").array().default([]),
    summary: text("summary"),
    analysedAt: timestamp("analysed_at").defaultNow(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    index("source_analyses_brand_idx").on(t.brandId),
    index("source_analyses_crawl_idx").on(t.crawlId),
  ]
);

export const sourceScores = pgTable(
  "source_scores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    domain: varchar("domain", { length: 255 }).notNull(),
    influenceScore: real("influence_score").default(0),
    authorityScore: real("authority_score").default(0),
    sentimentTowardBrand: real("sentiment_toward_brand").default(0),
    riskScore: real("risk_score").default(0),
    gapScore: real("gap_score").default(0),
    strengthScore: real("strength_score").default(0),
    computedAt: timestamp("computed_at").defaultNow(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    uniqueIndex("source_scores_brand_domain_idx").on(t.brandId, t.domain),
    index("source_scores_brand_idx").on(t.brandId),
  ]
);

export const competitorScores = pgTable(
  "competitor_scores",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "cascade" }).notNull(),
    competitorId: uuid("competitor_id").references(() => competitors.id, { onDelete: "cascade" }).notNull(),
    mentionRate: real("mention_rate").default(0),
    recommendationRate: real("recommendation_rate").default(0),
    avgRank: real("avg_rank"),
    shareOfVoice: real("share_of_voice").default(0),
    sentimentScore: real("sentiment_score").default(0),
    promptWins: integer("prompt_wins").default(0),
    promptLosses: integer("prompt_losses").default(0),
    aioAppearances: integer("aio_appearances").default(0),
    sourceFootprint: integer("source_footprint").default(0),
    urlFootprint: integer("url_footprint").default(0),
    momentumScore: real("momentum_score").default(0),
    computedAt: timestamp("computed_at").defaultNow(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (t) => [
    uniqueIndex("competitor_scores_brand_comp_idx").on(t.brandId, t.competitorId),
    index("competitor_scores_brand_idx").on(t.brandId),
  ]
);

// ─── Relations ───────────────────────────────────────────────────────────────

export const organizationsRelations = relations(organizations, ({ many }) => ({
  members: many(organizationMembers),
  brands: many(brands),
  locations: many(locations),
  languages: many(languages),
  reports: many(reports),
  auditLogs: many(auditLogs),
  usageRecords: many(usageRecords),
}));

export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(organizationMembers),
}));

export const organizationMembersRelations = relations(organizationMembers, ({ one }) => ({
  organization: one(organizations, {
    fields: [organizationMembers.organizationId],
    references: [organizations.id],
  }),
  user: one(users, {
    fields: [organizationMembers.userId],
    references: [users.id],
  }),
}));

export const brandsRelations = relations(brands, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [brands.organizationId],
    references: [organizations.id],
  }),
  profile: one(brandProfiles, { fields: [brands.id], references: [brandProfiles.brandId] }),
  competitors: many(competitors),
  products: many(products),
  promptGroups: many(promptGroups),
  prompts: many(prompts),
  recommendations: many(recommendations),
  snapshots: many(visibilitySnapshots),
  reports: many(reports),
}));

export const promptsRelations = relations(prompts, ({ one, many }) => ({
  brand: one(brands, { fields: [prompts.brandId], references: [brands.id] }),
  group: one(promptGroups, { fields: [prompts.promptGroupId], references: [promptGroups.id] }),
  product: one(products, { fields: [prompts.productId], references: [products.id] }),
  location: one(locations, { fields: [prompts.locationId], references: [locations.id] }),
  runs: many(promptRuns),
}));

export const promptRunsRelations = relations(promptRuns, ({ one }) => ({
  prompt: one(prompts, { fields: [promptRuns.promptId], references: [prompts.id] }),
  provider: one(aiProviders, { fields: [promptRuns.providerId], references: [aiProviders.id] }),
  analysis: one(answerAnalyses, { fields: [promptRuns.id], references: [answerAnalyses.promptRunId] }),
}));

export const answerAnalysesRelations = relations(answerAnalyses, ({ one }) => ({
  run: one(promptRuns, { fields: [answerAnalyses.promptRunId], references: [promptRuns.id] }),
}));

export const brandProfilesRelations = relations(brandProfiles, ({ one }) => ({
  brand: one(brands, { fields: [brandProfiles.brandId], references: [brands.id] }),
}));

export const competitorsRelations = relations(competitors, ({ one }) => ({
  brand: one(brands, { fields: [competitors.brandId], references: [brands.id] }),
}));

export const productsRelations = relations(products, ({ one }) => ({
  brand: one(brands, { fields: [products.brandId], references: [brands.id] }),
}));

export const promptGroupsRelations = relations(promptGroups, ({ one, many }) => ({
  brand: one(brands, { fields: [promptGroups.brandId], references: [brands.id] }),
  prompts: many(prompts),
}));

export const recommendationsRelations = relations(recommendations, ({ one }) => ({
  brand: one(brands, { fields: [recommendations.brandId], references: [brands.id] }),
}));

export const visibilitySnapshotsRelations = relations(visibilitySnapshots, ({ one }) => ({
  brand: one(brands, { fields: [visibilitySnapshots.brandId], references: [brands.id] }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  brand: one(brands, { fields: [reports.brandId], references: [brands.id] }),
  organization: one(organizations, { fields: [reports.organizationId], references: [organizations.id] }),
}));

export const aiProvidersRelations = relations(aiProviders, ({ many }) => ({
  runs: many(promptRuns),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  organization: one(organizations, { fields: [auditLogs.organizationId], references: [organizations.id] }),
  user: one(users, { fields: [auditLogs.userId], references: [users.id] }),
}));

export const usageRecordsRelations = relations(usageRecords, ({ one }) => ({
  organization: one(organizations, { fields: [usageRecords.organizationId], references: [organizations.id] }),
}));

export const locationsRelations = relations(locations, ({ one }) => ({
  organization: one(organizations, { fields: [locations.organizationId], references: [organizations.id] }),
}));

export const languagesRelations = relations(languages, ({ one }) => ({
  organization: one(organizations, { fields: [languages.organizationId], references: [organizations.id] }),
}));

export const competitorMentionsRelations = relations(competitorMentions, ({ one }) => ({
  analysis: one(answerAnalyses, { fields: [competitorMentions.analysisId], references: [answerAnalyses.id] }),
  run: one(promptRuns, { fields: [competitorMentions.promptRunId], references: [promptRuns.id] }),
  brand: one(brands, { fields: [competitorMentions.brandId], references: [brands.id] }),
  competitor: one(competitors, { fields: [competitorMentions.competitorId], references: [competitors.id] }),
}));

export const promptSnapshotsRelations = relations(promptSnapshots, ({ one }) => ({
  brand: one(brands, { fields: [promptSnapshots.brandId], references: [brands.id] }),
  prompt: one(prompts, { fields: [promptSnapshots.promptId], references: [prompts.id] }),
  batch: one(evaluationBatches, { fields: [promptSnapshots.batchId], references: [evaluationBatches.id] }),
}));

export const modelSnapshotsRelations = relations(modelSnapshots, ({ one }) => ({
  brand: one(brands, { fields: [modelSnapshots.brandId], references: [brands.id] }),
}));

export const locationSnapshotsRelations = relations(locationSnapshots, ({ one }) => ({
  brand: one(brands, { fields: [locationSnapshots.brandId], references: [brands.id] }),
}));

export const trendEventsRelations = relations(trendEvents, ({ one }) => ({
  brand: one(brands, { fields: [trendEvents.brandId], references: [brands.id] }),
  organization: one(organizations, { fields: [trendEvents.organizationId], references: [organizations.id] }),
  prompt: one(prompts, { fields: [trendEvents.promptId], references: [prompts.id] }),
  competitor: one(competitors, { fields: [trendEvents.competitorId], references: [competitors.id] }),
  batch: one(evaluationBatches, { fields: [trendEvents.batchId], references: [evaluationBatches.id] }),
}));

export const competitorSnapshotsRelations = relations(competitorSnapshots, ({ one }) => ({
  brand: one(brands, { fields: [competitorSnapshots.brandId], references: [brands.id] }),
  competitor: one(competitors, { fields: [competitorSnapshots.competitorId], references: [competitors.id] }),
}));

export const gapRecordsRelations = relations(gapRecords, ({ one }) => ({
  brand: one(brands, { fields: [gapRecords.brandId], references: [brands.id] }),
  organization: one(organizations, { fields: [gapRecords.organizationId], references: [organizations.id] }),
  affectedDomain: one(domains, { fields: [gapRecords.affectedDomainId], references: [domains.id] }),
}));

export const domainsRelations = relations(domains, ({ one, many }) => ({
  organization: one(organizations, { fields: [domains.organizationId], references: [organizations.id] }),
  urls: many(urls),
  sourceAppearances: many(sourceAppearances),
  sourceCrawls: many(sourceCrawls),
  sourceAnalyses: many(sourceAnalyses),
}));

export const urlsRelations = relations(urls, ({ one }) => ({
  organization: one(organizations, { fields: [urls.organizationId], references: [organizations.id] }),
  domain: one(domains, { fields: [urls.domainId], references: [domains.id] }),
}));

export const claimsRelations = relations(claims, ({ one }) => ({
  organization: one(organizations, { fields: [claims.organizationId], references: [organizations.id] }),
  brand: one(brands, { fields: [claims.brandId], references: [brands.id] }),
  runSample: one(promptRuns, { fields: [claims.runSampleId], references: [promptRuns.id] }),
}));
