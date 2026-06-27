import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, BarChart2, Globe, Search, TrendingUp, Zap, CheckCircle } from "lucide-react";

const FEATURES = [
  {
    icon: Search,
    title: "Track AI mentions",
    description:
      "Monitor how your brand appears in answers from ChatGPT, Claude, Gemini, and Perplexity across thousands of buyer-intent prompts.",
  },
  {
    icon: TrendingUp,
    title: "Compete for AI share",
    description:
      "See exactly where competitors beat you, which prompts you're missing, and how your Share of AI Voice changes week over week.",
  },
  {
    icon: BarChart2,
    title: "AI Visibility Score",
    description:
      "A single 0–100 score that captures mention rate, rank, recommendation strength, sentiment, and source quality.",
  },
  {
    icon: Globe,
    title: "Multi-language tracking",
    description:
      "Track prompts in English, Norwegian, German, French, Spanish, and more. AI answers vary by language and market.",
  },
  {
    icon: Zap,
    title: "Actionable recommendations",
    description:
      "Get specific content briefs for comparison pages, FAQs, integration pages, and structured data that improve AI visibility.",
  },
  {
    icon: CheckCircle,
    title: "Weekly executive reports",
    description:
      "Automated email summaries with score changes, wins, losses, competitor movements, and top recommended actions.",
  },
];

const SOCIAL_PROOF = [
  { label: "AI platforms monitored", value: "5+" },
  { label: "Prompt intent types", value: "13" },
  { label: "Languages supported", value: "10+" },
  { label: "Metrics tracked", value: "12" },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-[#EFEBE6]">
      {/* Nav */}
      <nav className="flex items-center justify-between px-6 h-14 border-b border-[#D8D3CD] bg-[#EFEBE6] sticky top-0 z-50">
        <Link href="/" className="font-semibold text-sm text-[#1E2426]">
          clevvr.io
        </Link>
        <div className="hidden md:flex items-center gap-6 text-xs text-[#6E7775]">
          <Link href="/pricing" className="hover:text-[#1E2426] transition-colors">Pricing</Link>
          <Link href="/security" className="hover:text-[#1E2426] transition-colors">Security</Link>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-6 py-20 text-center max-w-3xl mx-auto">
        <Badge variant="secondary" className="mb-6 inline-flex">
          AI Search Intelligence
        </Badge>
        <h1 className="text-4xl md:text-5xl font-semibold text-[#1E2426] leading-tight mb-6 tracking-tight">
          Does AI recommend
          <br />
          your brand?
        </h1>
        <p className="text-base text-[#6E7775] max-w-xl mx-auto mb-8 leading-relaxed">
          Buyers ask AI what to buy. clevvr.io tracks whether your brand appears in those answers,
          how it&apos;s described, who beats you, and exactly what to do about it.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/signup">
              Start tracking free
              <ArrowRight className="h-4 w-4 ml-1" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/pricing">View pricing</Link>
          </Button>
        </div>
      </section>

      {/* Stats bar */}
      <section className="border-y border-[#D8D3CD] bg-white py-8 px-6">
        <div className="max-w-3xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {SOCIAL_PROOF.map((s) => (
            <div key={s.label}>
              <p className="text-2xl font-semibold text-[#1E2426] tabular-nums">{s.value}</p>
              <p className="text-xs text-[#6E7775] mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Problem section */}
      <section className="px-6 py-16 max-w-3xl mx-auto">
        <div className="bg-white border border-[#D8D3CD] rounded p-6 md:p-8">
          <Badge variant="muted" className="mb-4">The problem</Badge>
          <h2 className="text-xl font-semibold text-[#1E2426] mb-3 tracking-tight">
            Google rankings are no longer enough
          </h2>
          <p className="text-sm text-[#6E7775] leading-relaxed mb-4">
            Buyers now ask AI tools for recommendations, comparisons, and purchase advice.
            They&apos;re asking &ldquo;what&apos;s the best CRM for a 10-person startup?&rdquo; and acting on the answer.
          </p>
          <p className="text-sm text-[#6E7775] leading-relaxed">
            If your brand doesn&apos;t appear in those answers — or appears with wrong information,
            weak sentiment, or ranked below competitors — you&apos;re losing deals you don&apos;t even know about.
          </p>
        </div>
      </section>

      {/* Features grid */}
      <section className="px-6 pb-16 max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <Badge variant="secondary" className="mb-3">What we track</Badge>
          <h2 className="text-2xl font-semibold text-[#1E2426] tracking-tight">
            Complete AI visibility intelligence
          </h2>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white border border-[#D8D3CD] rounded p-5 hover:border-[#1E2426] transition-colors"
              >
                <div className="flex items-center gap-2.5 mb-3">
                  <div className="h-7 w-7 rounded bg-[#E8F8F9] flex items-center justify-center shrink-0">
                    <Icon className="h-3.5 w-3.5 text-[#0B6E88]" />
                  </div>
                  <p className="text-sm font-semibold text-[#1E2426]">{f.title}</p>
                </div>
                <p className="text-xs text-[#6E7775] leading-relaxed">{f.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Example prompt section */}
      <section className="bg-[#1E2426] px-6 py-14">
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-xs text-[#6E7775] mb-4 uppercase tracking-widest">Example</p>
          <div className="bg-[#2d3638] border border-[#3d4648] rounded p-5 text-left mb-4">
            <p className="text-xs text-[#6E7775] mb-2">Prompt sent to ChatGPT-4o</p>
            <p className="text-sm text-white font-mono">
              &ldquo;Best AI customer support tools for Shopify stores in 2025&rdquo;
            </p>
          </div>
          <div className="bg-[#2d3638] border border-[#3d4648] rounded p-5 text-left">
            <p className="text-xs text-[#6E7775] mb-3">clevvr.io analysis</p>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <p className="text-[#6E7775]">Brand mentioned</p>
                <p className="text-[#1A7F5A] font-semibold mt-0.5">Yes (rank #2)</p>
              </div>
              <div>
                <p className="text-[#6E7775]">Recommended</p>
                <p className="text-[#1A7F5A] font-semibold mt-0.5">Yes — strong</p>
              </div>
              <div>
                <p className="text-[#6E7775]">Sentiment</p>
                <p className="text-white mt-0.5">Positive</p>
              </div>
              <div>
                <p className="text-[#6E7775]">Top competitor</p>
                <p className="text-[#C0392B] mt-0.5">Competitor A (#1)</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-16 text-center max-w-xl mx-auto">
        <h2 className="text-2xl font-semibold text-[#1E2426] mb-3 tracking-tight">
          Start tracking your AI visibility
        </h2>
        <p className="text-sm text-[#6E7775] mb-6">
          Set up in minutes. No credit card required for the Starter plan.
        </p>
        <Button asChild size="lg">
          <Link href="/signup">
            Get started free
            <ArrowRight className="h-4 w-4 ml-1" />
          </Link>
        </Button>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#D8D3CD] px-6 py-6">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#6E7775]">
          <p className="font-semibold text-[#1E2426]">clevvr.io</p>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-[#1E2426] transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-[#1E2426] transition-colors">Terms</Link>
            <Link href="/security" className="hover:text-[#1E2426] transition-colors">Security</Link>
            <Link href="/pricing" className="hover:text-[#1E2426] transition-colors">Pricing</Link>
          </div>
          <p>© 2025 clevvr.io</p>
        </div>
      </footer>
    </div>
  );
}
