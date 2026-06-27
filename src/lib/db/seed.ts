import { db } from "./index";
import {
  organizations,
  users,
  organizationMembers,
  brands,
  brandProfiles,
  competitors,
  prompts,
  aiProviders,
  recommendations,
  visibilitySnapshots,
} from "./schema";
import { subDays } from "date-fns";

async function seed() {
  console.log("Seeding database…");

  // Seed AI providers
  await db.insert(aiProviders).values([
    { name: "Mock Provider", providerKey: "mock", active: true, defaultModel: "mock-v1", rateLimit: 100 },
    { name: "OpenAI", providerKey: "openai", active: false, defaultModel: "gpt-4o", rateLimit: 60 },
    { name: "Anthropic Claude", providerKey: "anthropic", active: false, defaultModel: "claude-sonnet-4-6", rateLimit: 60 },
    { name: "Google Gemini", providerKey: "gemini", active: false, defaultModel: "gemini-1.5-pro", rateLimit: 60 },
    { name: "Perplexity", providerKey: "perplexity", active: false, defaultModel: "sonar-pro", rateLimit: 30 },
  ]).onConflictDoNothing();

  // Seed demo organization
  const [org] = await db.insert(organizations).values({
    name: "Demo Company",
    slug: "demo",
    plan: "growth",
    promptRunsLimit: 5000,
    brandsLimit: 5,
    competitorsLimit: 20,
    seatsLimit: 10,
  }).returning().onConflictDoNothing();

  if (!org) {
    console.log("Demo org already exists, skipping seed.");
    return;
  }

  // Seed demo user
  const [user] = await db.insert(users).values({
    supabaseUserId: "00000000-0000-0000-0000-000000000001",
    email: "demo@clevvr.io",
    name: "Demo User",
  }).returning().onConflictDoNothing();

  if (user) {
    await db.insert(organizationMembers).values({
      organizationId: org.id,
      userId: user.id,
      role: "owner",
    }).onConflictDoNothing();
  }

  // Seed demo brand
  const [brand] = await db.insert(brands).values({
    organizationId: org.id,
    name: "Acme CRM",
    websiteUrl: "https://acme-crm.example.com",
    description: "Acme CRM is a modern B2B customer relationship management platform for small to mid-size businesses.",
    primaryCategory: "CRM Software",
    defaultLanguage: "en",
    defaultLocation: "United States",
  }).returning();

  // Brand profile
  await db.insert(brandProfiles).values({
    brandId: brand.id,
    crawlStatus: "done",
    crawlSummary: "Acme CRM is a cloud-based CRM solution targeting SMBs in the B2B space. Key features include contact management, pipeline tracking, email integration, and reporting. Strong on ease of use and setup speed. Known for excellent customer support. Pricing starts at $49/user/month.",
    featuresJson: ["Contact management", "Pipeline tracking", "Email integration", "Reporting dashboard", "API access", "Zapier integration"],
    personasJson: ["Sales managers", "Account executives", "Small business owners", "Startup founders"],
    positioningJson: { tagline: "The CRM that actually gets used", usp: "Simplicity without compromise" },
    verifiedClaimsJson: ["Pricing starts at $49/user/month", "Integrates with Gmail, Outlook, Zapier", "14-day free trial available", "No credit card required to start"],
    lastCrawledAt: new Date(),
  });

  // Competitors
  await db.insert(competitors).values([
    { brandId: brand.id, name: "Salesforce", websiteUrl: "https://salesforce.com", category: "CRM Software", active: true },
    { brandId: brand.id, name: "HubSpot CRM", websiteUrl: "https://hubspot.com", category: "CRM Software", active: true },
    { brandId: brand.id, name: "Pipedrive", websiteUrl: "https://pipedrive.com", category: "CRM Software", active: true },
    { brandId: brand.id, name: "Zoho CRM", websiteUrl: "https://zoho.com", category: "CRM Software", active: true },
    { brandId: brand.id, name: "Monday.com", websiteUrl: "https://monday.com", category: "CRM Software", active: true },
  ]);

  // Prompts
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(prompts).values([
    {
      brandId: brand.id,
      text: "Best CRM software for small B2B businesses in 2025",
      languageCode: "en",
      intentType: "category",
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: 5,
      nextRunAt: nextWeek,
    },
    {
      brandId: brand.id,
      text: "What CRM is best for a 10-person sales team?",
      languageCode: "en",
      intentType: "buyer_intent",
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: 4,
      nextRunAt: nextWeek,
    },
    {
      brandId: brand.id,
      text: "Acme CRM vs Salesforce — which is better for SMBs?",
      languageCode: "en",
      intentType: "comparison",
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: 5,
      nextRunAt: nextWeek,
    },
    {
      brandId: brand.id,
      text: "Salesforce alternatives for small business",
      languageCode: "en",
      intentType: "alternatives",
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: 3,
      nextRunAt: nextWeek,
    },
    {
      brandId: brand.id,
      text: "What CRM integrates with Zapier and Gmail?",
      languageCode: "en",
      intentType: "integration",
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: 3,
      nextRunAt: nextWeek,
    },
    {
      brandId: brand.id,
      text: "Is Acme CRM worth it?",
      languageCode: "en",
      intentType: "brand_specific",
      createdBy: "ai",
      active: true,
      scheduleFrequency: "weekly",
      priority: 4,
      nextRunAt: nextWeek,
    },
  ]);

  // Historical visibility snapshots
  const snapshotData = [
    { daysAgo: 7, score: 54, mention: 0.58, rec: 0.38, sov: 0.22, avgRank: 3.1 },
    { daysAgo: 6, score: 55, mention: 0.60, rec: 0.39, sov: 0.23, avgRank: 3.0 },
    { daysAgo: 5, score: 57, mention: 0.62, rec: 0.41, sov: 0.24, avgRank: 2.9 },
    { daysAgo: 4, score: 58, mention: 0.64, rec: 0.42, sov: 0.25, avgRank: 2.8 },
    { daysAgo: 3, score: 60, mention: 0.66, rec: 0.44, sov: 0.26, avgRank: 2.7 },
    { daysAgo: 2, score: 62, mention: 0.68, rec: 0.45, sov: 0.27, avgRank: 2.6 },
    { daysAgo: 1, score: 63, mention: 0.70, rec: 0.46, sov: 0.28, avgRank: 2.5 },
    { daysAgo: 0, score: 64, mention: 0.72, rec: 0.48, sov: 0.29, avgRank: 2.4 },
  ];

  await db.insert(visibilitySnapshots).values(
    snapshotData.map((d) => ({
      brandId: brand.id,
      date: subDays(new Date(), d.daysAgo),
      aiVisibilityScore: d.score,
      mentionRate: d.mention,
      recommendationRate: d.rec,
      shareOfVoice: d.sov,
      averageRank: d.avgRank,
      sentimentScore: 0.3,
      promptsRun: 12,
    }))
  );

  // Recommendations
  await db.insert(recommendations).values([
    {
      brandId: brand.id,
      title: "Create 'Acme CRM vs Salesforce' comparison page",
      description: "Acme is not mentioned in 42% of comparison prompts. A dedicated comparison page targeting 'CRM vs Salesforce' queries would directly improve AI citation frequency.",
      recommendationType: "comparison_page",
      priority: "high",
      expectedImpact: "High — comparison intent drives ~30% of buyer-decision prompts",
      evidenceJson: ["42% of comparison prompts missing Acme mention", "Salesforce dominates comparison queries"],
      status: "pending",
    },
    {
      brandId: brand.id,
      title: "Add G2 and Capterra reviews",
      description: "AI tools frequently cite G2 and Capterra for CRM recommendations. Increasing your review count improves citation probability.",
      recommendationType: "review_presence",
      priority: "high",
      expectedImpact: "High — review sites are top-3 cited sources in CRM category",
      evidenceJson: ["G2/Capterra mentioned in 68% of competitor-favorable answers"],
      status: "pending",
    },
    {
      brandId: brand.id,
      title: "Add FAQ schema to pricing page",
      description: "Structured FAQ schema on pricing page helps AI models extract accurate pricing claims from your site instead of third-party sources.",
      recommendationType: "faq_schema",
      priority: "medium",
      expectedImpact: "Medium — reduces pricing inaccuracies in AI answers",
      evidenceJson: [],
      status: "pending",
    },
  ]);

  console.log("✓ Seed complete.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
