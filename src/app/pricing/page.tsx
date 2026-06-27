import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle } from "lucide-react";

const PLANS = [
  {
    name: "Starter",
    price: "$49",
    period: "/month",
    description: "For founders and small teams starting out with AI visibility.",
    features: [
      "1 brand",
      "50 tracked prompts",
      "Weekly tracking",
      "1 language / location",
      "Basic dashboard",
      "Mock AI provider (no real API costs)",
    ],
    cta: "Get started",
    href: "/signup",
    highlight: false,
  },
  {
    name: "Growth",
    price: "$149",
    period: "/month",
    description: "For growing teams tracking competitors across markets.",
    features: [
      "5 brands",
      "500 tracked prompts / month",
      "Daily, weekly, or monthly tracking",
      "Up to 20 competitors",
      "5 language / location combos",
      "Executive email reports",
      "Recommendations engine",
      "ChatGPT + Claude + Gemini adapters",
    ],
    cta: "Get started",
    href: "/signup",
    highlight: true,
  },
  {
    name: "Agency",
    price: "$499",
    period: "/month",
    description: "For agencies managing AI visibility across multiple client brands.",
    features: [
      "20 brands",
      "5,000 tracked prompts / month",
      "All tracking frequencies",
      "Unlimited competitors",
      "20+ language / location combos",
      "White-label exports",
      "Client workspaces",
      "Team roles (owner / admin / member / viewer)",
      "Priority support",
    ],
    cta: "Get started",
    href: "/signup",
    highlight: false,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "For large organizations with custom security, SLA, and key requirements.",
    features: [
      "Unlimited brands",
      "Custom prompt run limits",
      "SSO / SAML",
      "Customer-owned API keys",
      "Custom data retention",
      "Dedicated support",
      "SLA",
      "Security review",
      "DPA and compliance documentation",
    ],
    cta: "Contact us",
    href: "mailto:enterprise@clevvr.io",
    highlight: false,
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-dvh bg-[#EFEBE6]">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 h-14 border-b border-[#D8D3CD] bg-[#EFEBE6]">
        <Link href="/" className="font-semibold text-sm text-[#1E2426]">clevvr.io</Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm"><Link href="/login">Sign in</Link></Button>
          <Button asChild size="sm"><Link href="/signup">Get started</Link></Button>
        </div>
      </nav>

      <div className="px-6 py-16 max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <Badge variant="secondary" className="mb-4">Pricing</Badge>
          <h1 className="text-3xl font-semibold text-[#1E2426] tracking-tight mb-3">
            Simple, transparent pricing
          </h1>
          <p className="text-sm text-[#6E7775] max-w-md mx-auto">
            Scale as your AI visibility practice grows. All plans include the core dashboard,
            prompt management, and competitor tracking.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`bg-white border rounded p-6 flex flex-col gap-5 ${
                plan.highlight
                  ? "border-[#1E2426] ring-1 ring-[#1E2426]"
                  : "border-[#D8D3CD]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-[#1E2426]">{plan.name}</p>
                  {plan.highlight && <Badge variant="default" className="text-[10px]">Popular</Badge>}
                </div>
                <div className="flex items-end gap-0.5">
                  <p className="text-2xl font-semibold text-[#1E2426] tabular-nums">{plan.price}</p>
                  {plan.period && <p className="text-xs text-[#6E7775] mb-0.5">{plan.period}</p>}
                </div>
                <p className="text-xs text-[#6E7775] mt-2 leading-relaxed">{plan.description}</p>
              </div>

              <ul className="flex flex-col gap-2 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-xs text-[#1E2426]">
                    <CheckCircle className="h-3.5 w-3.5 text-[#1A7F5A] shrink-0 mt-px" />
                    {f}
                  </li>
                ))}
              </ul>

              <Button
                asChild
                variant={plan.highlight ? "default" : "outline"}
                size="sm"
                className="w-full"
              >
                <Link href={plan.href}>{plan.cta}</Link>
              </Button>
            </div>
          ))}
        </div>

        <p className="text-center text-xs text-[#6E7775] mt-8">
          All prices in USD. Annual billing available at 20% discount.
          Pricing dimensions include prompt runs, brands, competitors, seats, language/location combos, and sampling depth.
        </p>
      </div>
    </div>
  );
}
