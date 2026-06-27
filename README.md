# clevvr.io

AI Visibility Intelligence — track how your brand appears in ChatGPT, Claude, Gemini, and Perplexity answers.

## What it does

- Executes prompts against AI systems on a schedule and captures their raw answers
- Analyses each answer for brand mentions, rank position, sentiment, and competitor co-mentions
- Computes an **AI Visibility Score** (0–100) across five dimensions
- Surfaces actionable recommendations to improve AI citation frequency
- Sends scheduled email reports to your team
- Multi-tenant: supports multiple organisations, brands, and team members with RBAC

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 App Router (TypeScript) |
| Styling | Tailwind CSS v4 |
| Database | Supabase (Postgres) via Drizzle ORM |
| Auth | Supabase Auth |
| Background jobs | Inngest v4 |
| Email | Resend + React Email |
| Payments | Stripe |
| Deployment | Vercel |

---

## Local development

### 1. Clone and install

```bash
git clone <repo-url> clevvr.io
cd clevvr.io
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in at minimum:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
DATABASE_URL=postgres://...
```

Everything else is optional for local development — the mock AI provider works without any API keys.

### 3. Set up the database

```bash
npm run db:push    # push schema to Supabase
npm run db:seed    # optional: load demo data
```

### 4. Start the dev server

```bash
npm run dev
```

App runs at `http://localhost:3000`.

### 5. Start Inngest (background jobs)

In a second terminal:

```bash
npx inngest-cli@latest dev
```

This runs the Inngest dev server which processes background jobs locally.

---

## Database commands

```bash
npm run db:generate   # generate SQL migrations from schema changes
npm run db:migrate    # apply migrations
npm run db:push       # push schema directly (dev/staging)
npm run db:studio     # open Drizzle Studio (visual DB browser)
npm run db:seed       # seed demo data
```

---

## Testing

```bash
npm test                # run unit tests (Vitest)
npm run test:watch      # watch mode
npm run test:coverage   # coverage report

npm run test:e2e        # run Playwright E2E tests (requires running server)
npm run test:e2e:ui     # open Playwright UI
```

Unit tests cover:
- `src/lib/metrics.ts` — visibility score calculation
- `src/lib/ai/analysis.ts` — heuristic answer analysis
- `src/lib/utils.ts` — utility functions
- RBAC role hierarchy

E2E tests cover:
- Auth flows (login, signup, redirect)
- Marketing pages (landing, pricing, privacy, terms, security)
- API security (unauthenticated 401/403 enforcement)

---

## Deployment (Vercel)

1. Push to GitHub
2. Import project in Vercel
3. Add all environment variables (see `SETUP_CHECKLIST.md`)
4. Deploy

The build requires no `DATABASE_URL` or API keys at build time — the DB connection is lazy (only opens on first request).

### Post-deploy

```bash
# Run once against production DB
DATABASE_URL=<prod-url> npm run db:push
```

---

## Project structure

```
src/
├── app/
│   ├── (auth)/          # login, signup pages
│   ├── api/             # API routes
│   │   ├── organizations/
│   │   ├── billing/
│   │   ├── webhooks/stripe/
│   │   └── inngest/
│   ├── app/             # authenticated app
│   │   ├── [org]/
│   │   │   ├── dashboard/
│   │   │   ├── brands/[brandId]/
│   │   │   ├── members/
│   │   │   ├── settings/
│   │   │   └── billing/
│   │   └── onboarding/
│   ├── pricing/
│   ├── privacy/
│   ├── terms/
│   └── security/
├── components/
│   ├── ui/              # base components (Button, Card, Input…)
│   ├── layout/          # Sidebar, Topbar
│   └── charts/          # recharts wrappers
├── emails/              # React Email templates
├── lib/
│   ├── ai/
│   │   ├── providers/   # mock, openai, anthropic adapters
│   │   └── analysis.ts  # heuristic + LLM answer analysis
│   ├── db/
│   │   ├── schema.ts    # Drizzle schema
│   │   ├── index.ts     # lazy DB singleton
│   │   └── seed.ts
│   ├── jobs/            # Inngest functions
│   ├── auth.ts          # RBAC helpers
│   ├── audit.ts
│   ├── metrics.ts       # visibility score engine
│   └── stripe.ts
└── types/

tests/
├── unit/               # Vitest unit tests
└── e2e/                # Playwright E2E tests
```

---

## Environment variables reference

See `.env.example` for all variables with comments.  
See `SETUP_CHECKLIST.md` for step-by-step instructions on where to get each value.

---

## AI providers

| Key | Provider | Model | Notes |
|---|---|---|---|
| `mock` | Mock (built-in) | — | Free, realistic fake answers. Default. |
| `openai` | OpenAI | gpt-4o | Requires `OPENAI_API_KEY` |
| `anthropic` | Anthropic | claude-sonnet-4-6 | Requires `ANTHROPIC_API_KEY` |
| `gemini` | Google | gemini-1.5-pro | Requires `GOOGLE_API_KEY` |
| `perplexity` | Perplexity | sonar-pro | Requires `PERPLEXITY_API_KEY` |

---

## Security

- Row-level access control at the Postgres level (org-scoped queries on every request)
- RBAC: Owner → Admin → Member → Viewer
- Supabase Auth (secure cookie sessions)
- Audit log for all sensitive mutations
- Stripe handles all payment data (PCI compliant)

See the `/security` page for full details.

---

## License

Proprietary — all rights reserved.
