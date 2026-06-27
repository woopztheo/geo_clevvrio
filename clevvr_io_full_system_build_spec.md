# clevvr.io — Full System Build Specification + Claude Build Prompt

**Product:** clevvr.io  
**Category:** AI Visibility Intelligence / AI Search Intelligence / Share of AI Voice  
**Core promise:** Track, understand, and improve how a brand, product, and competitors appear in AI-generated answers across languages, locations, buyer intents, and AI platforms.

---

## 1. Product thesis

Traditional SEO tracks how brands rank in search engines. Buyers are now asking AI systems what to buy, who to trust, what to compare, and which products fit their needs. clevvr.io tracks whether a brand appears in those AI answers, how it is described, who beats it, what sources influence the answer, and what the brand should change to improve visibility.

**One-liner:**  
clevvr.io shows how your brand performs in AI search, compares you against competitors, and tells you exactly what to improve.

**Sharper pitch:**  
Google rankings are no longer enough. Buyers now ask AI tools for recommendations, comparisons, and purchase advice. clevvr.io monitors whether your brand appears in those answers, how AI describes you, which competitors win, and what actions will improve your AI visibility.

---

## 2. Target users

### Primary users

- B2B SaaS marketing teams
- Founders and CEOs
- Growth teams
- SEO and content teams
- Product marketing teams
- Agencies managing visibility for multiple clients

### Secondary users

- Ecommerce operators
- Consumer brands
- Reputation and PR teams
- Market intelligence teams

---

## 3. Core use cases

1. A company wants to know if AI tools recommend them when buyers ask category, comparison, or problem-based prompts.
2. A marketer wants to track AI visibility against competitors across ChatGPT, Perplexity, Gemini, Claude, and Google AI experiences where technically and legally available.
3. A founder wants a weekly executive summary showing whether visibility improved or declined.
4. An agency wants to monitor multiple client brands and export reports.
5. A company launching in several markets wants to track prompts by language and location.
6. A product team wants to know which features AI associates with the brand.
7. A content team wants specific recommendations for pages, comparisons, FAQs, citations, and structured data that could improve AI visibility.

---

## 4. Product workflow

### Step 1 — Add brand

User creates an organization and adds a brand profile.

Required:

- Website URL
- Brand name
- Primary category
- Preferred prompting language or languages
- Primary target location or locations

Optional:

- Brand description
- Product names
- Product URLs
- Product catalog upload
- Feature list
- Sales collateral upload
- FAQ upload
- ICP/personas
- Target industries
- Competitors
- Existing SEO keywords
- Markets and languages
- Excluded topics
- Compliance restrictions

The system crawls and analyzes the brand website to create a structured brand profile.

---

### Step 2 — Configure language and location

The user can choose:

- Prompt languages: English, Norwegian, German, French, Spanish, Danish, Swedish, etc.
- Default language per workspace
- Location contexts: country, region, city, or market cluster
- AI answer locale: neutral global, United States, United Kingdom, Norway, Germany, EU, etc.
- Optional user persona context by location

Examples:

- Language: Norwegian Bokmål  
  Location: Norway  
  Prompt: “Beste regnskapssystem for små bedrifter i Norge”

- Language: English  
  Location: United States  
  Prompt: “Best accounting software for freelancers in the US”

- Language: German  
  Location: Germany  
  Prompt: “Beste CRM-Software für kleine B2B-Unternehmen in Deutschland”

Location matters because AI recommendations, citations, laws, pricing, integrations, availability, and brand familiarity can vary by market.

---

### Step 3 — Track competitors

Users can manually add competitors or let the system suggest them.

Competitor source inputs:

- User-entered competitors
- Website analysis
- SERP-like category analysis where available
- AI-generated competitor suggestions
- Review sites and directories where available
- Product catalog overlap
- Uploaded sales battlecards

For each competitor, store:

- Name
- Website
- Category
- Product names
- Market focus
- Known strengths
- Known weaknesses
- Whether competitor is actively tracked

---

### Step 4 — Generate and manage prompts

clevvr.io supports three prompt creation methods.

#### 4.1 AI-suggested prompts

The system generates prompts based on:

- Brand website
- Product pages
- Competitors
- Category
- Customer personas
- Buyer journey stages
- Use cases
- Features
- Locations
- Languages
- Existing keywords
- Uploaded products

Prompt categories:

- Discovery prompts
- Category prompts
- Problem-based prompts
- Use-case prompts
- Comparison prompts
- Alternative prompts
- Brand-specific prompts
- Feature-specific prompts
- Product recommendation prompts
- Pricing/value prompts
- Integration prompts
- Localized market prompts
- Transactional/buyer-intent prompts

Examples:

- “Best AI customer support tools for Shopify stores”
- “Intercom alternatives for ecommerce support”
- “Which AI chatbot integrates with Shopify and Zendesk?”
- “Best project management tools for startups in Norway”
- “Is [Brand] good for enterprise teams?”
- “What are the pros and cons of [Brand]?”

#### 4.2 User-defined prompts

Users can enter their own prompts manually.

Each prompt supports:

- Prompt text
- Language
- Location
- Persona
- Intent type
- Category
- Tags
- Frequency
- Priority
- Platforms to test
- Active/inactive status

#### 4.3 Product-based prompt generation

Users can upload products or features they want to check. The system generates relevant prompts for each product.

Product inputs:

- Product name
- Product URL
- Product category
- Description
- Features
- Price range
- Target buyer
- Integrations
- Geography availability
- Competitors

Generated prompts should include category discovery, competitor comparison, problem-solution, alternatives, and buyer-decision prompts.

---

### Step 5 — Set tracking frequency

Users choose frequency at workspace, prompt group, or individual prompt level.

Supported cadences:

- Daily
- Weekly
- Monthly
- Custom schedule
- Campaign mode
- Launch mode

Future optional triggers:

- After website crawl changes
- After new content is published
- After competitor change
- After new PR/backlink/citation source is detected
- After product launch
- After negative AI sentiment is detected

---

### Step 6 — Run AI visibility checks

The system runs configured prompts across selected AI platforms.

Potential platforms:

- ChatGPT-compatible API models where available
- Claude API where available
- Gemini API where available
- Perplexity API where available
- Search/AI overview providers where technically and legally available
- Other answer engines added through provider abstraction

Important: only use providers through official APIs, approved integrations, or compliant data-access methods. Do not scrape platforms in violation of terms.

For each run, store:

- Prompt
- Prompt language
- Prompt location
- Platform
- Model/provider
- Timestamp
- Raw answer
- Parsed answer
- Mentioned brands
- Rank/order of mentions
- Whether tracked brand was mentioned
- Whether tracked brand was recommended
- Competitors mentioned
- Sentiment
- Answer confidence
- Citations/sources when available
- Source domains
- Claims made about the brand
- Feature associations
- Pricing claims
- Risky or incorrect claims
- Screenshots or raw artifacts only where allowed

---

## 5. Core metrics

### AI Visibility Score

A composite score from 0–100 calculated from:

- Mention rate
- Average rank/order
- Recommendation strength
- Sentiment
- Prompt coverage
- Buyer-intent visibility
- Competitor share comparison
- Source quality
- Citation presence
- Accuracy of brand description
- Language/location coverage

### Share of AI Voice

Percentage of relevant AI answers in which each brand appears.

### Average AI rank

Average position/order of brand mention in generated answers.

### Recommendation rate

Percentage of prompts where the brand is actively recommended, not merely mentioned.

### Sentiment score

Positive, neutral, mixed, or negative assessment based on AI answer language.

### Claim accuracy score

How accurate AI-generated claims are compared against verified brand profile and uploaded materials.

### Source influence score

Which domains and citations appear to influence AI answers.

### Language/location coverage

Visibility segmented by language and market.

### Competitive displacement

Prompts where competitors appear but the tracked brand does not.

---

## 6. Dashboard requirements

### 6.1 Executive overview

Show at a glance:

- AI Visibility Score
- Score change over time
- Share of AI Voice
- Mention rate
- Recommendation rate
- Average rank
- Sentiment
- Top winning prompt categories
- Top losing prompt categories
- Biggest competitor threat
- Biggest improvement opportunity

### 6.2 Prompt results table

Columns:

- Prompt
- Language
- Location
- Intent
- Platform
- Brand mentioned: yes/no
- Brand rank
- Recommended: yes/no
- Sentiment
- Competitors mentioned
- Last run
- Trend
- Action needed

Filters:

- Brand
- Workspace
- Platform
- Language
- Location
- Intent
- Prompt group
- Product
- Competitor
- Date range
- Mentioned/missing
- Sentiment
- Priority

### 6.3 Competitor leaderboard

Show:

- Competitor name
- Share of AI Voice
- Average rank
- Recommendation rate
- Sentiment
- Top prompts won
- Prompt categories won
- Markets/languages won
- Trend over time

### 6.4 Prompt detail page

For each prompt:

- Prompt text
- Language
- Location
- Persona/context
- Run history
- AI answers by platform
- Parsed mentions
- Brand rank
- Competitors
- Sentiment
- Citations/sources
- Answer diff over time
- Claims about the brand
- Potential inaccuracies
- Recommended actions

### 6.5 Brand narrative page

Show what AI commonly says about the brand:

- Common descriptors
- Common strengths
- Common weaknesses
- Feature associations
- Missing differentiators
- Incorrect claims
- Pricing mentions
- Use cases AI associates with the brand
- Personas AI recommends the brand for

### 6.6 Source/citation intelligence

Show:

- Most cited domains
- Which sources mention the brand
- Which sources mention competitors
- Sources influencing competitor wins
- Missing review/directories/comparison sites
- Content opportunities

### 6.7 Recommendations page

Turn data into actions.

Recommendation types:

- Create comparison page
- Improve product page clarity
- Add pricing information
- Add integration page
- Add use-case landing page
- Add localized content
- Add FAQ/schema markup
- Improve third-party review presence
- Publish “best X for Y” page
- Fix incorrect information in source content
- Update docs/knowledge base
- Add structured product data
- Secure citations from authoritative sources

Each recommendation should include:

- Priority
- Expected impact
- Evidence
- Affected prompts
- Competitors involved
- Suggested content brief
- Owner
- Status

---

## 7. Executive email summary

Users can configure email reports:

- Daily
- Weekly
- Monthly
- Custom

Email should include:

- AI Visibility Score change
- Share of AI Voice change
- Mention rate change
- Recommendation rate change
- Biggest wins
- Biggest losses
- Competitors gaining visibility
- Language/location changes
- New inaccurate claims
- Top recommended actions
- Link to dashboard

Example subject:

`clevvr.io: Your AI visibility changed this week`

Example summary:

> Your AI Visibility Score increased from 58 to 64. You appeared in 72% of tracked prompts, up from 61%. Your strongest category was “AI customer support tools.” Your weakest category was “Shopify support automation.” Competitor A appeared more often than you in buyer-intent prompts. AI tools mention your ease of use, but rarely mention your integrations. Recommended action: publish or improve a page targeting “best AI chatbot for Shopify support.”

---

## 8. Design system

### Brand name

**clevvr.io**

### Visual feel

Clean, precise, analytical, calm, executive-friendly. The product should feel like a serious intelligence dashboard, not a toy AI app.

### Font

Use **IBM Plex Mono** globally.

Implementation:

- Use `@fontsource/ibm-plex-mono` or Google Fonts with proper preload.
- Fallback: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`.

### Colors

```css
:root {
  --background-warm-snow: #EFEBE6;
  --main-text-deep-charcoal: #1E2426;
  --card-background-soft-white: #FFFFFF;
  --light-ice-blue: #E8F8F9;
  --muted-text-stone-grey: #6E7775;
}
```

### Usage

- App background: Warm Snow `#EFEBE6`
- Main text: Deep Charcoal `#1E2426`
- Cards: Soft White `#FFFFFF`
- Highlight panels, badges, subtle charts: Light Ice Blue `#E8F8F9`
- Secondary copy, timestamps, muted states: Stone Grey `#6E7775`

### UI principles

- Generous spacing
- Crisp borders
- Minimal shadows
- Monospace-driven data density
- Clear hierarchy despite single font family
- Executive summary first, detail second
- Tables must be readable and filterable
- Avoid flashy gradients
- Avoid bloated animations
- Prioritize speed and clarity

### Components

Build reusable components:

- App shell
- Sidebar navigation
- Topbar
- Metric card
- Trend card
- Competitor leaderboard
- Prompt result table
- Prompt detail drawer
- Status badge
- Sentiment badge
- Language/location selector
- Platform selector
- Date range picker
- Recommendation card
- Email preview card
- Empty state
- Loading skeleton
- Error state
- Onboarding checklist

---

## 9. Recommended technical architecture

Claude should choose a practical production-grade stack. Suggested stack:

### Frontend

- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui or custom component system
- React Hook Form
- Zod validation
- TanStack Table
- Recharts or Tremor-style chart components

### Backend

- Next.js API routes or separate Node.js service
- TypeScript
- PostgreSQL
- Prisma ORM or Drizzle ORM
- Redis for queues/cache/rate limits
- Background jobs with BullMQ, Inngest, Trigger.dev, or Temporal
- Object storage for uploads and crawl artifacts

### Auth and tenancy

- Auth.js, Clerk, Supabase Auth, or another production-ready auth provider
- Organization/workspace model
- Role-based access control
- Multi-tenant data isolation

### AI providers

Use provider abstraction:

- OpenAI-compatible provider adapter
- Anthropic adapter
- Google Gemini adapter
- Perplexity adapter
- Future provider interface

Do not hard-code a single AI vendor.

### Email

- Resend, Postmark, or SendGrid
- React Email templates
- User-configurable reporting schedules

### Billing

- Stripe subscriptions
- Plans based on prompt runs, seats, tracked brands, competitors, languages/locations, and report frequency

### Observability

- Structured logs
- Error tracking
- Audit logs
- Job monitoring
- LLM run cost tracking
- Provider latency tracking
- Rate-limit event tracking

---

## 10. Data model

Core tables/entities:

### users

- id
- email
- name
- avatar_url
- created_at
- updated_at

### organizations

- id
- name
- slug
- billing_customer_id
- plan
- created_at
- updated_at

### organization_members

- id
- organization_id
- user_id
- role: owner/admin/member/viewer
- created_at

### brands

- id
- organization_id
- name
- website_url
- description
- primary_category
- default_language
- default_location
- created_at
- updated_at

### brand_profiles

- id
- brand_id
- crawl_summary
- products_json
- features_json
- personas_json
- positioning_json
- verified_claims_json
- last_crawled_at

### locations

- id
- organization_id
- name
- country_code
- region
- city
- locale
- timezone

### languages

- id
- organization_id
- code
- name
- enabled

### competitors

- id
- brand_id
- name
- website_url
- description
- category
- active
- created_at

### products

- id
- brand_id
- name
- url
- description
- category
- features_json
- target_personas_json
- active

### prompt_groups

- id
- brand_id
- name
- description
- priority

### prompts

- id
- brand_id
- prompt_group_id
- product_id nullable
- text
- language_code
- location_id nullable
- persona
- intent_type
- priority
- active
- created_by: ai/user/import
- schedule_frequency
- created_at
- updated_at

### ai_providers

- id
- name
- provider_key
- active

### prompt_runs

- id
- prompt_id
- provider_id
- model
- run_started_at
- run_completed_at
- status
- raw_answer
- normalized_answer
- error_message
- token_usage_json
- cost

### answer_analyses

- id
- prompt_run_id
- brand_mentioned
- brand_rank
- brand_recommended
- recommendation_strength
- sentiment
- confidence
- mentioned_brands_json
- competitors_mentioned_json
- citations_json
- source_domains_json
- claims_json
- inaccuracies_json
- feature_associations_json
- parsed_at

### visibility_snapshots

- id
- brand_id
- date
- platform
- language_code
- location_id nullable
- ai_visibility_score
- share_of_voice
- mention_rate
- average_rank
- recommendation_rate
- sentiment_score

### recommendations

- id
- brand_id
- title
- description
- recommendation_type
- priority
- expected_impact
- evidence_json
- affected_prompts_json
- status
- owner_user_id nullable
- created_at
- updated_at

### reports

- id
- organization_id
- brand_id
- report_type
- frequency
- recipients_json
- last_sent_at
- next_send_at
- active

### audit_logs

- id
- organization_id
- user_id nullable
- action
- entity_type
- entity_id
- metadata_json
- created_at

---

## 11. AI evaluation pipeline

### 11.1 Crawl and brand understanding

1. Crawl allowed pages from brand website.
2. Respect robots.txt and rate limits.
3. Extract meaningful content.
4. Summarize brand, products, features, positioning, target customers, integrations, markets, and claims.
5. Store verified claims separately from inferred summaries.
6. Generate initial prompt suggestions.

### 11.2 Prompt generation

For each language/location/persona/category:

1. Generate candidate prompts.
2. Deduplicate prompts.
3. Classify intent.
4. Score priority.
5. Ask user to approve, edit, or reject.
6. Store prompt provenance.

### 11.3 Prompt execution

1. Select due prompts.
2. Queue platform/model runs.
3. Apply provider rate limits.
4. Add language and location context safely.
5. Run prompts.
6. Store raw answer.
7. Parse answer through a separate analysis step.
8. Extract mentions, ranks, competitors, sentiment, claims, citations, and recommendation strength.
9. Update metrics and snapshots.
10. Generate recommendations.

### 11.4 Sampling and variance

AI answers vary. Support multiple samples per prompt.

- Default: 3 samples for high-priority prompts
- Configurable sample count
- Store variance
- Report averages and confidence bands
- Flag unstable prompts

### 11.5 Claims and hallucination handling

For each answer:

- Extract claims about tracked brand
- Compare against verified brand profile and uploaded source materials
- Classify as verified, unsupported, likely incorrect, or unknown
- Flag risky claims in dashboard and email

---

## 12. Security and privacy requirements

Security is a core product requirement, not a later task.

### 12.1 Standards to follow

Build with reference to:

- OWASP ASVS 5.0.0 for application security verification
- OWASP Top 10 for LLM Applications 2025, especially prompt injection, insecure output handling, sensitive information disclosure, and excessive agency
- NIST AI RMF and NIST Generative AI Profile for AI risk management

### 12.2 Authentication

- Use secure authentication provider or battle-tested auth library.
- Enforce email verification.
- Support SSO/SAML later for enterprise.
- Support MFA where provider allows.
- Never store plaintext passwords.
- Protect session cookies with secure, httpOnly, sameSite settings.

### 12.3 Authorization

- Enforce organization-level tenancy on every query.
- Use role-based access control.
- Never rely only on frontend checks.
- Add database-level tenant isolation where practical.
- Prevent IDOR vulnerabilities.
- Log permission-sensitive actions.

### 12.4 Data protection

- Encrypt secrets at rest.
- Use HTTPS everywhere.
- Do not log API keys, tokens, raw credentials, or sensitive uploaded content.
- Minimize stored personal data.
- Add data retention controls.
- Add customer data deletion/export.
- Separate production, staging, and development data.

### 12.5 Upload security

- Restrict allowed file types.
- Enforce file size limits.
- Scan uploads where possible.
- Store uploads in private object storage.
- Use signed URLs with short expiry.
- Never execute uploaded files.

### 12.6 LLM security

- Treat all crawled website text, uploaded files, and model outputs as untrusted input.
- Never allow model output to directly execute code, modify billing, change permissions, or send emails without deterministic checks.
- Do not pass secrets into LLM prompts.
- Sanitize and validate all model outputs with schemas.
- Use structured output parsing where possible.
- Separate system/developer instructions from untrusted content.
- Add prompt injection detection and defensive prompting.
- Store prompt provenance and model metadata.
- Add human approval for high-impact actions.

### 12.7 Provider key management

- Store provider API keys in environment variables or secret manager.
- Support customer-owned keys later, encrypted per organization.
- Rotate keys.
- Scope keys by environment.
- Track usage and costs.

### 12.8 Rate limiting and abuse prevention

- Rate limit login, signup, API routes, prompt generation, crawl jobs, and provider calls.
- Add bot protection on public forms.
- Add job quotas per plan.
- Prevent runaway background jobs.
- Add spending caps per organization.

### 12.9 Secure coding

- Validate all input with Zod or equivalent.
- Use parameterized queries through ORM.
- Use CSP headers.
- Protect against CSRF where relevant.
- Escape output and avoid unsafe HTML rendering.
- Use dependency scanning.
- Add tests for tenant isolation.

### 12.10 Compliance readiness

Design for:

- GDPR
- Data deletion
- Data export
- DPA readiness
- Subprocessor list
- Audit logs
- Enterprise security questionnaire readiness

---

## 13. Pages and routes

### Public marketing site

- `/`
- `/pricing`
- `/login`
- `/signup`
- `/privacy`
- `/terms`
- `/security`

### App

- `/app`
- `/app/onboarding`
- `/app/[org]/dashboard`
- `/app/[org]/brands`
- `/app/[org]/brands/[brandId]`
- `/app/[org]/brands/[brandId]/prompts`
- `/app/[org]/brands/[brandId]/competitors`
- `/app/[org]/brands/[brandId]/products`
- `/app/[org]/brands/[brandId]/runs`
- `/app/[org]/brands/[brandId]/sources`
- `/app/[org]/brands/[brandId]/recommendations`
- `/app/[org]/brands/[brandId]/reports`
- `/app/[org]/settings`
- `/app/[org]/billing`
- `/app/[org]/members`

---

## 14. API requirements

Create typed API routes or server actions for:

- Auth callbacks
- Organization CRUD
- Brand CRUD
- Website crawl initiation
- Crawl status
- Competitor CRUD
- Product CRUD
- Prompt generation
- Prompt CRUD
- Prompt run creation
- Prompt run status
- Dashboard metrics
- Report configuration
- Email preview
- Recommendations CRUD
- Billing portal
- Webhooks for Stripe and job provider

All APIs must:

- Authenticate user
- Authorize organization access
- Validate input
- Return typed errors
- Log meaningful events without leaking secrets

---

## 15. Background jobs

Required jobs:

- Crawl website
- Analyze website/brand profile
- Generate prompt suggestions
- Run scheduled prompts
- Analyze prompt answers
- Calculate visibility snapshots
- Generate recommendations
- Send executive reports
- Sync billing state
- Cleanup expired artifacts

Job requirements:

- Idempotency
- Retry with backoff
- Dead-letter handling
- Rate limits
- Per-organization quotas
- Cost tracking
- Structured logging

---

## 16. Billing model

Suggested plans:

### Starter

- 1 brand
- Limited prompts
- Weekly tracking
- 1 language/location
- Basic dashboard

### Growth

- Multiple brands
- More prompts
- Daily/weekly/monthly tracking
- Competitor tracking
- Executive emails
- Multi-language/location

### Agency

- Multiple client workspaces
- White-label exports
- Many brands
- Team roles
- Client reports

### Enterprise

- SSO
- Custom retention
- Dedicated limits
- Security review
- Custom provider keys
- SLA

Pricing dimensions:

- Prompt runs per month
- Number of brands
- Number of competitors
- Number of seats
- Number of language/location combinations
- Report frequency
- Sampling depth

---

## 17. Testing requirements

### Unit tests

- Scoring functions
- Prompt classification
- Recommendation generation
- Parser schemas
- RBAC helpers
- Date/frequency logic

### Integration tests

- Authenticated API routes
- Tenant isolation
- Prompt run lifecycle
- Email report generation
- Billing webhook handling

### E2E tests

- Signup/onboarding
- Add brand
- Generate prompts
- Approve prompts
- Run prompts
- View dashboard
- Configure email report

### Security tests

- IDOR tests
- Tenant boundary tests
- Input validation tests
- Prompt injection simulations
- Upload validation tests

---

## 18. Acceptance criteria

The system is complete when:

1. A user can sign up, create an organization, and add a brand.
2. The user can enter a website URL and the system builds a brand profile.
3. The user can select preferred prompt languages and locations.
4. The user can add competitors manually or approve suggested competitors.
5. The system can generate suggested prompts across languages, locations, intents, competitors, and products.
6. The user can add custom prompts.
7. The user can upload or create product entries and generate product-based prompts.
8. The user can configure tracking cadence.
9. Scheduled jobs run prompts across configured AI providers.
10. The system parses answers into mentions, ranks, sentiment, competitors, citations, claims, and recommendation strength.
11. Dashboard shows AI Visibility Score, share of voice, prompt results, competitor leaderboard, trends, and recommendations.
12. Executive email reports are generated and sent on schedule.
13. Billing, quotas, auth, RBAC, audit logs, and security controls are implemented.
14. Tests cover critical business and security logic.
15. The UI uses the clevvr.io design system with IBM Plex Mono and specified colors.

---

# First Claude Prompt to Build the Entire System

Copy and paste the following prompt into Claude.

```text
You are Claude acting as a senior full-stack product engineer, security architect, UX engineer, and technical product manager. Build the complete production-grade system described below for clevvr.io. This is not an MVP. Do not simplify the scope unless something is technically impossible in the current environment; if so, implement a clean abstraction, stub, or interface and clearly mark what must be connected in production.

Product name: clevvr.io
Category: AI Visibility Intelligence / AI Search Intelligence / Share of AI Voice
Core promise: Track how a brand performs in AI search, compare it against competitors, and recommend concrete improvements.

The system must let users:
1. Sign up and create an organization/workspace.
2. Add a brand by website URL.
3. Select preferred prompt language(s).
4. Select target location(s)/markets for prompting.
5. Crawl and analyze the website to build a structured brand profile.
6. Add or approve suggested competitors.
7. Generate AI-suggested prompts.
8. Add custom prompts.
9. Upload or define products/features and generate product-based prompts.
10. Configure tracking frequency: daily, weekly, monthly, or custom.
11. Run prompts across AI providers through a provider abstraction layer.
12. Analyze responses for brand mentions, rank/order, competitors, sentiment, recommendation strength, citations/sources, claims, inaccuracies, and feature associations.
13. Calculate AI Visibility Score, Share of AI Voice, mention rate, recommendation rate, average rank, sentiment score, source influence, and language/location coverage.
14. Show an executive dashboard with trends, prompt-level results, competitor leaderboard, source/citation intelligence, brand narrative analysis, and recommendations.
15. Send executive email summaries on the configured cadence.
16. Support billing, usage quotas, RBAC, audit logs, and secure multi-tenant data isolation.

Design system:
- Brand: clevvr.io
- Font: IBM Plex Mono everywhere.
- Background Warm Snow: #EFEBE6
- Main text Deep Charcoal: #1E2426
- Card background Soft White: #FFFFFF
- Light Ice Blue: #E8F8F9
- Muted text Stone Grey: #6E7775
- UI should feel precise, calm, analytical, executive-friendly, and clean.
- Use generous spacing, crisp borders, minimal shadows, clear data hierarchy, readable tables, and reusable components.

Preferred stack unless there is a strong reason to change it:
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui or custom accessible components
- PostgreSQL
- Prisma or Drizzle ORM
- Redis + BullMQ/Inngest/Trigger.dev/Temporal for background jobs
- Object storage abstraction for uploads and crawl artifacts
- Auth.js/Clerk/Supabase Auth or equivalent production-ready auth
- Stripe for billing
- Resend/Postmark/SendGrid for email
- Zod for validation
- TanStack Table for data tables
- Recharts or similar for charts

Security requirements:
- Treat security as core functionality.
- Follow OWASP ASVS 5.0.0 principles for application security.
- Follow OWASP Top 10 for LLM Applications 2025 principles, especially prompt injection, insecure output handling, sensitive information disclosure, excessive agency, and supply-chain risks.
- Follow NIST AI RMF / Generative AI Profile principles for AI risk management.
- Enforce authentication and organization-level authorization on every API/server action.
- Implement RBAC: owner, admin, member, viewer.
- Prevent IDOR vulnerabilities.
- Validate all inputs with schemas.
- Never trust frontend checks only.
- Add audit logs for sensitive actions.
- Never log secrets, API keys, credentials, or sensitive uploaded content.
- Store secrets only in environment variables or secret manager-compatible configuration.
- Use secure cookies and CSRF protections where relevant.
- Use safe headers/CSP where relevant.
- Do not let LLM output directly execute code, mutate billing, change permissions, or send external communications without deterministic validation.
- Treat crawled website text, uploaded files, user prompts, and model outputs as untrusted input.
- Use structured output parsing for LLM analyses.
- Add tenant isolation tests.
- Add rate limits and quota enforcement.
- Add spending caps for AI provider usage.

Build the following major modules:

1. Public marketing pages:
- Landing page
- Pricing page
- Login/signup pages
- Privacy page
- Terms page
- Security page

2. App shell:
- Organization-aware routing
- Sidebar navigation
- Topbar
- Workspace switcher if practical
- User menu
- Billing link
- Responsive layout

3. Onboarding:
- Create organization
- Add brand name and website URL
- Select default language(s)
- Select target location(s)
- Add competitors or continue with suggested competitors
- Choose initial tracking cadence
- Generate first prompt set

4. Brand management:
- Brand CRUD
- Website URL
- Brand profile
- Products/features
- Languages
- Locations
- Competitors
- Crawl status

5. Website crawler and brand analyzer:
- Respect robots.txt and rate limits where feasible.
- Crawl allowed pages.
- Extract clean text.
- Summarize the brand, products, features, target users, positioning, markets, integrations, and verified claims.
- Store verified claims separately from inferred summaries.
- Generate suggested competitors and prompts from the extracted profile.
- Use background jobs.
- Add retry/backoff/idempotency.

6. Prompt system:
- AI-generated prompts
- User-defined prompts
- Product-based prompts
- Prompt groups
- Prompt languages
- Prompt locations
- Prompt persona/context
- Intent types: discovery, category, problem-based, comparison, alternatives, brand-specific, feature-specific, product recommendation, pricing/value, integration, local market, buyer-intent.
- Prompt approval/edit/reject flow
- Priority and active/inactive state
- Frequency per prompt or group

7. AI provider abstraction:
- Define an interface for providers.
- Implement adapters for at least mock provider plus placeholders for OpenAI-compatible, Anthropic, Gemini, and Perplexity providers.
- Provider adapters must return normalized answer objects.
- Add rate limits, retries, errors, latency, token usage, and cost tracking.
- Do not hard-code a single vendor.

8. Prompt run pipeline:
- Find due prompts.
- Queue prompt runs.
- Run each prompt by selected provider/model.
- Store raw answers.
- Analyze answers in a separate step.
- Support multiple samples per prompt for variance.
- Store run status, model, provider, token usage, cost, timestamps, and errors.

9. Answer analysis:
- Extract whether tracked brand is mentioned.
- Extract brand rank/order.
- Extract whether brand is recommended.
- Extract recommendation strength.
- Extract sentiment.
- Extract competitors mentioned.
- Extract cited sources/domains when available.
- Extract claims made about the brand.
- Compare claims against verified brand profile where possible.
- Mark claims as verified, unsupported, likely incorrect, or unknown.
- Extract feature associations and positioning language.
- Store structured analysis in database.

10. Metrics engine:
- AI Visibility Score 0–100.
- Share of AI Voice.
- Mention rate.
- Average rank.
- Recommendation rate.
- Sentiment score.
- Claim accuracy score.
- Source influence score.
- Language/location coverage.
- Competitive displacement.
- Daily/weekly/monthly snapshots.
- Trend calculations.

11. Dashboard:
- Executive overview with AI Visibility Score and trend.
- Share of AI Voice chart.
- Mention rate chart.
- Recommendation rate chart.
- Average rank trend.
- Sentiment summary.
- Top wins and losses.
- Biggest competitor threat.
- Biggest improvement opportunity.
- Filters for brand, provider, language, location, prompt group, product, competitor, date range, sentiment, mentioned/missing, and priority.

12. Prompt results table:
- Prompt
- Language
- Location
- Intent
- Platform/provider
- Brand mentioned yes/no
- Brand rank
- Recommended yes/no
- Sentiment
- Competitors mentioned
- Last run
- Trend
- Action needed
- Use a robust data table with sorting, filtering, and pagination.

13. Prompt detail page/drawer:
- Prompt text
- Metadata
- Run history
- Raw/normalized answers
- Parsed analysis
- Brand/competitor mentions
- Sentiment
- Citations/sources
- Claims and inaccuracies
- Answer diff over time
- Recommendations

14. Competitor leaderboard:
- Competitor name
- Share of AI Voice
- Average rank
- Recommendation rate
- Sentiment
- Top prompts won
- Prompt categories won
- Language/location wins
- Trend over time

15. Brand narrative page:
- Common descriptors
- Common strengths
- Common weaknesses
- Missing differentiators
- Incorrect or unsupported claims
- Pricing mentions
- Use cases AI associates with the brand
- Personas AI recommends the brand for
- Feature associations

16. Source/citation intelligence:
- Most cited domains
- Sources mentioning tracked brand
- Sources mentioning competitors
- Sources influencing competitor wins
- Missing source opportunities
- Content/reputation opportunities

17. Recommendations engine:
- Generate actionable recommendations from results.
- Types: comparison page, product page improvement, pricing clarity, integration page, use-case page, localized content, FAQ/schema, review presence, “best X for Y” content, incorrect info fix, docs/knowledge base update, structured product data, authoritative citation opportunities.
- Each recommendation must include title, description, priority, expected impact, evidence, affected prompts, competitors, status, and owner.

18. Executive email reports:
- Configurable daily/weekly/monthly/custom schedules.
- Recipients per organization/brand.
- Email preview.
- Include visibility score changes, share of voice changes, mention rate, recommendation rate, wins/losses, competitor movement, language/location changes, inaccurate claims, and top actions.
- Use a production email provider abstraction.

19. Billing and quotas:
- Stripe integration structure.
- Plans based on prompt runs, brands, competitors, seats, language/location combinations, report frequency, and sampling depth.
- Enforce quotas before scheduling/running prompts.
- Show usage dashboard.
- Add billing portal link.
- Handle webhooks securely with signature verification.

20. Admin/settings:
- Organization settings
- Members and roles
- Brand settings
- Languages
- Locations
- Provider settings
- Report settings
- Billing
- Audit log

21. Data model:
Create a complete database schema for users, organizations, organization_members, brands, brand_profiles, locations, languages, competitors, products, prompt_groups, prompts, ai_providers, prompt_runs, answer_analyses, visibility_snapshots, recommendations, reports, audit_logs, billing/usage tables, and any join tables needed.

22. Tests:
- Unit tests for scoring, prompt classification, parser schemas, RBAC helpers, frequency logic, recommendation generation.
- Integration tests for authenticated APIs, tenant isolation, prompt lifecycle, email report generation, billing webhook handling.
- E2E tests for signup/onboarding/add brand/generate prompts/approve prompts/run prompts/view dashboard/configure report.
- Security tests for IDOR, tenant isolation, input validation, prompt injection simulations, upload validation.

23. Developer experience:
- Provide clear README.
- Provide env.example.
- Provide setup scripts.
- Provide seed data.
- Provide local mock AI provider so the app works without real API keys.
- Provide typed interfaces and comments where useful.
- Keep code clean, modular, and maintainable.

Implementation approach:
- First inspect the existing repository if one exists.
- Then propose the file structure.
- Then implement the complete system in coherent phases, but actually write the code.
- Do not stop at planning.
- Use strong TypeScript types.
- Prefer server-side authorization and validation.
- Keep UI consistent with the design system.
- Make mock data realistic.
- Make the application runnable locally.
- Where external services are required, create safe abstractions and documented environment variables.

Acceptance criteria:
- App runs locally.
- User can complete onboarding.
- User can create organization and brand.
- User can select prompt language(s) and location(s).
- User can add competitors and products.
- System can generate prompts.
- User can approve/edit prompts.
- Prompt runs can execute using a mock provider.
- Answers are analyzed and metrics are calculated.
- Dashboard displays meaningful data.
- Executive email preview works.
- Reports can be scheduled.
- Billing and quotas are represented and enforced in code structure.
- RBAC and tenant isolation are enforced server-side.
- Critical tests are present.
- UI uses IBM Plex Mono and the specified colors.

Now build clevvr.io as a real production-grade system. Start by creating or updating the project structure, then implement the database schema, auth/tenancy foundation, design system, app shell, onboarding, brand ingestion, prompt generation, prompt runs, analysis pipeline, metrics dashboard, reports, billing/quotas, tests, and documentation.
```

---

## Notes for Claude execution

When using this prompt in Claude, the best workflow is:

1. Start in a fresh repository or existing Next.js repository.
2. Ask Claude to inspect the codebase first.
3. Ask Claude to implement in batches, but keep this full system prompt as the source of truth.
4. Require working code after each batch.
5. Run tests and fix errors continuously.
6. Keep all provider integrations behind interfaces so the app works locally with mock providers first.

---

## Recommended first implementation milestones

Even though the target is the full system, build in this dependency order:

1. Project setup, design tokens, app shell
2. Auth, organizations, RBAC, tenancy
3. Database schema and seed data
4. Brand onboarding and language/location setup
5. Competitors/products/prompts CRUD
6. Website crawl abstraction and mock analyzer
7. Prompt generation
8. AI provider abstraction with mock provider
9. Prompt run pipeline
10. Answer analysis and metrics engine
11. Dashboard and tables
12. Recommendations
13. Reports and email preview
14. Billing/quotas
15. Security hardening and tests
16. Production deployment documentation
