import Link from "next/link";
import { Shield, Lock, Database, Globe, Users, FileText } from "lucide-react";

export const metadata = {
  title: "Security — clevvr.io",
};

const PRACTICES = [
  {
    icon: Lock,
    title: "Encryption everywhere",
    desc: "All data is encrypted in transit (TLS 1.3) and at rest (AES-256). API keys and secrets are never stored in plaintext.",
  },
  {
    icon: Database,
    title: "Row-level security",
    desc: "Every database query is scoped to the authenticated organisation. Cross-tenant data access is impossible by design — enforced at the Postgres level.",
  },
  {
    icon: Users,
    title: "Role-based access control",
    desc: "Four-tier RBAC: Owner → Admin → Member → Viewer. Every API endpoint validates your role before serving data or executing mutations.",
  },
  {
    icon: Shield,
    title: "Auth via Supabase",
    desc: "Authentication is handled by Supabase (built on GoTrue). We use secure cookie-based sessions and never store passwords ourselves.",
  },
  {
    icon: Globe,
    title: "Audit logging",
    desc: "All sensitive actions (member changes, brand mutations, plan changes) are written to an immutable audit log with user ID, IP, and timestamp.",
  },
  {
    icon: FileText,
    title: "Stripe PCI compliance",
    desc: "Payment card data is handled exclusively by Stripe. clevvr.io never sees, stores, or transmits card numbers.",
  },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#EFEBE6]">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-8">
          <Link href="/" className="text-xs text-[#6E7775] hover:text-[#1E2426] transition-colors">
            ← Back to home
          </Link>
        </div>

        <div className="mb-10">
          <h1 className="text-3xl font-bold text-[#1E2426] mb-3">Security</h1>
          <p className="text-sm text-[#6E7775] leading-relaxed max-w-xl">
            Security is a first-class requirement at clevvr.io. Here's how we protect your data and access.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-12">
          {PRACTICES.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="bg-white border border-[#D8D3CD] rounded p-5">
                <Icon className="h-4 w-4 text-[#1E2426] mb-3" />
                <h3 className="text-sm font-semibold text-[#1E2426] mb-1">{p.title}</h3>
                <p className="text-xs text-[#6E7775] leading-relaxed">{p.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="bg-[#1E2426] text-white rounded p-6">
          <h2 className="text-sm font-semibold mb-2">Report a vulnerability</h2>
          <p className="text-xs text-[#9BA9A7] leading-relaxed mb-3">
            If you discover a security vulnerability, please report it responsibly. We commit to acknowledging reports within 48 hours and resolving critical issues within 7 days.
          </p>
          <a
            href="mailto:security@clevvr.io"
            className="text-xs font-medium underline text-white hover:text-[#E8F8F9] transition-colors"
          >
            security@clevvr.io
          </a>
        </div>
      </div>
    </div>
  );
}
