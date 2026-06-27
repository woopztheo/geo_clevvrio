# clevvr.io — Setup Checklist

Everything you need to collect before the system goes live. Work through each section, then paste the values into your `.env` file (copy from `.env.example`).

---

## 1. Supabase

Create a project at [app.supabase.com](https://app.supabase.com).

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → `anon` `public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API → `service_role` key (keep secret) |
| `DATABASE_URL` | Project Settings → Database → Connection string → **Transaction pooler** (port 6543) |

**After getting credentials:**
```bash
npm run db:push    # pushes schema to Supabase
npm run db:seed    # optional: seeds demo data
```

**Auth settings to configure in Supabase dashboard:**
- Authentication → URL Configuration → Site URL: `https://yourdomain.com`
- Authentication → URL Configuration → Redirect URLs: `https://yourdomain.com/api/auth/callback`
- Email templates: optionally customise the "Confirm signup" email

---

## 2. Stripe

Create an account at [dashboard.stripe.com](https://dashboard.stripe.com).

| Variable | Where to find it |
|---|---|
| `STRIPE_SECRET_KEY` | Developers → API keys → Secret key (`sk_live_...` or `sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Developers → Webhooks → your endpoint → Signing secret |

**Webhook setup:**
- Add endpoint: `https://yourdomain.com/api/webhooks/stripe`
- Events to subscribe: `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`

**Create products + prices (one per plan):**

| Variable | Plan | Suggested price |
|---|---|---|
| `STRIPE_STARTER_PRICE_ID` | Starter | $49/month recurring |
| `STRIPE_GROWTH_PRICE_ID` | Growth | $149/month recurring |
| `STRIPE_AGENCY_PRICE_ID` | Agency | $499/month recurring |

Create these in Stripe Dashboard → Products → Add product → Add price → copy the `price_xxx` ID.

---

## 3. Resend (email)

Create an account at [resend.com](https://resend.com).

| Variable | How to get it |
|---|---|
| `RESEND_API_KEY` | Resend dashboard → API Keys → Create API Key |
| `EMAIL_FROM` | A verified sender address, e.g. `clevvr.io <reports@yourdomain.com>` |

**Domain verification:**
- Resend → Domains → Add domain → follow DNS instructions for your domain
- You must own the domain used in `EMAIL_FROM`

---

## 4. AI Providers (all optional — mock works without any keys)

The mock provider is enabled by default and costs nothing. Add real providers when you're ready.

| Variable | Where to get it |
|---|---|
| `OPENAI_API_KEY` | [platform.openai.com](https://platform.openai.com) → API keys |
| `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) → API keys |
| `GOOGLE_API_KEY` | [aistudio.google.com](https://aistudio.google.com) → Get API key |
| `PERPLEXITY_API_KEY` | [perplexity.ai](https://www.perplexity.ai) → Settings → API |

**Analysis provider** (set to use LLM-based answer analysis instead of heuristic):
```
ANALYSIS_PROVIDER=anthropic   # or openai, gemini — defaults to heuristic
```

---

## 5. Inngest (background jobs)

For local development, Inngest dev server runs automatically — no keys needed.

For production (Vercel):
1. Go to [app.inngest.com](https://app.inngest.com) → create an account
2. Create an app → copy the keys below
3. Add the Inngest Vercel integration (optional but recommended for auto-sync)

| Variable | Where to find it |
|---|---|
| `INNGEST_EVENT_KEY` | Inngest dashboard → your app → Event Key |
| `INNGEST_SIGNING_KEY` | Inngest dashboard → your app → Signing Key |

**Register your endpoint in Inngest dashboard:**
- URL: `https://yourdomain.com/api/inngest`

---

## 6. Vercel (deployment)

1. Push this repo to GitHub
2. Go to [vercel.com](https://vercel.com) → Import project → select the repo
3. Framework: Next.js (auto-detected)
4. Add all `.env` variables in Vercel → Project → Settings → Environment Variables
5. Deploy

**Domain setup:**
- Vercel → Domains → add your custom domain
- Update `NEXT_PUBLIC_APP_URL` to `https://yourdomain.com`
- Update Supabase redirect URLs to match

---

## 7. One-time after first deploy

```bash
# Run from local machine with DATABASE_URL pointing to prod Supabase
npm run db:push     # apply schema (if not already done)
npm run db:seed     # optional: loads demo org/brand data
```

---

## Summary checklist

- [ ] Supabase project created, 4 env vars copied
- [ ] Supabase auth redirect URLs set to production domain
- [ ] Stripe products + prices created, 5 env vars copied
- [ ] Stripe webhook endpoint registered and secret copied
- [ ] Resend account created, domain verified, 2 env vars copied
- [ ] At least one AI provider key added (or mock is fine to start)
- [ ] Inngest app created, 2 env vars copied, endpoint registered
- [ ] All env vars added to Vercel project
- [ ] Deployed and `npm run db:push` run against production DB
