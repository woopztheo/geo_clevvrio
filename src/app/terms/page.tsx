import Link from "next/link";

export const metadata = {
  title: "Terms of Service — clevvr.io",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#EFEBE6]">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-8">
          <Link href="/" className="text-xs text-[#6E7775] hover:text-[#1E2426] transition-colors">
            ← Back to home
          </Link>
        </div>
        <h1 className="text-3xl font-bold text-[#1E2426] mb-2">Terms of Service</h1>
        <p className="text-sm text-[#6E7775] mb-10">Last updated: June 2026</p>

        <div className="space-y-8">
          <section>
            <h2 className="text-lg font-semibold mb-3">1. Acceptance of terms</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              By creating an account or using clevvr.io you agree to these Terms of Service. If you do not agree, do not use the service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-3">2. Service description</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              clevvr.io is an AI Visibility Intelligence platform. We execute prompts against third-party AI systems, analyse results for brand mentions, and provide scoring and recommendations. Results depend on the behaviour of third-party AI providers which we do not control.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-3">3. Acceptable use</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              You may only use clevvr.io for lawful purposes. You must not use the service to: scrape or abuse third-party AI APIs in violation of their terms; submit prompts that are illegal, defamatory, or harmful; or attempt to circumvent rate limits or billing controls.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-3">4. Subscriptions and billing</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              Paid plans are billed monthly in advance via Stripe. You may cancel at any time; your access continues until the end of the current billing period. We reserve the right to change pricing with 30 days notice.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-3">5. Intellectual property</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              You retain ownership of your brand data, prompts, and configurations. clevvr.io retains ownership of the platform software, scoring algorithms, and UI. AI-generated content in prompt run results is owned by you subject to the applicable AI provider's terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-3">6. Disclaimers and limitation of liability</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              The service is provided "as is". AI visibility scores and recommendations are informational only and do not constitute marketing, legal, or business advice. We are not liable for decisions made based on platform outputs. Our liability is limited to the amount you paid in the 3 months preceding any claim.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-3">7. Termination</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              We may suspend or terminate accounts that violate these terms. You may delete your account at any time via workspace settings.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold mb-3">8. Contact</h2>
            <p className="text-sm text-[#6E7775] leading-relaxed">
              Questions? Email <a href="mailto:legal@clevvr.io" className="text-[#1E2426] underline">legal@clevvr.io</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
