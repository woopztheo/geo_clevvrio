export type UserRole = "owner" | "admin" | "member" | "viewer";

export type PromptIntentType =
  | "discovery"
  | "category"
  | "problem_based"
  | "comparison"
  | "alternatives"
  | "brand_specific"
  | "feature_specific"
  | "product_recommendation"
  | "pricing_value"
  | "integration"
  | "local_market"
  | "buyer_intent";

export type PromptCreatedBy = "ai" | "user" | "import";

export type ScheduleFrequency = "daily" | "weekly" | "monthly" | "custom";

export type SentimentLabel = "positive" | "neutral" | "mixed" | "negative";

export type ClaimStatus = "verified" | "unsupported" | "likely_incorrect" | "unknown";

export type RecommendationType =
  | "comparison_page"
  | "product_page_improvement"
  | "pricing_clarity"
  | "integration_page"
  | "use_case_page"
  | "localized_content"
  | "faq_schema"
  | "review_presence"
  | "best_x_for_y_content"
  | "incorrect_info_fix"
  | "docs_update"
  | "structured_data"
  | "citation_opportunity";

export type RecommendationStatus = "pending" | "in_progress" | "done" | "dismissed";

export type RecommendationPriority = "critical" | "high" | "medium" | "low";

export type PromptRunStatus = "pending" | "running" | "completed" | "failed";

export type AIProvider = "mock" | "openai" | "anthropic" | "gemini" | "perplexity";

export type ReportType = "executive_summary";
export type ReportFrequency = "daily" | "weekly" | "monthly";

export type Plan = "starter" | "growth" | "agency" | "enterprise";

// UI types
export interface NavItem {
  label: string;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

export interface MetricCard {
  label: string;
  value: string | number;
  change?: number;
  trend?: "up" | "down" | "neutral";
  description?: string;
}

// API response types
export interface ApiError {
  message: string;
  code?: string;
  field?: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: ApiError;
}

// Pagination
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
