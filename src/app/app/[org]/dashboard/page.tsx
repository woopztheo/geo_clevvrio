import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { users, organizations, organizationMembers, brands, visibilitySnapshots } from "@/lib/db/schema";
import { eq, and, desc, gte } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { TrendingUp, TrendingDown, Minus, ArrowRight, Plus } from "lucide-react";
import { formatPercent, formatScore } from "@/lib/utils";

interface PageProps {
  params: Promise<{ org: string }>;
}

function TrendIcon({ trend }: { trend: "up" | "down" | "neutral" }) {
  if (trend === "up") return <TrendingUp className="h-3.5 w-3.5 text-[#1A7F5A]" />;
  if (trend === "down") return <TrendingDown className="h-3.5 w-3.5 text-[#C0392B]" />;
  return <Minus className="h-3.5 w-3.5 text-[#6E7775]" />;
}

interface MetricCardProps {
  label: string;
  value: string;
  change?: number;
  description?: string;
}

function MetricCard({ label, value, change, description }: MetricCardProps) {
  const trend = change === undefined ? "neutral" : change > 0 ? "up" : change < 0 ? "down" : "neutral";
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs text-[#6E7775] mb-2">{label}</p>
        <div className="flex items-end justify-between gap-2">
          <p className="text-2xl font-semibold text-[#1E2426] tabular-nums">{value}</p>
          {change !== undefined && (
            <div className={`flex items-center gap-1 text-xs font-medium mb-0.5 ${
              trend === "up" ? "text-[#1A7F5A]" : trend === "down" ? "text-[#C0392B]" : "text-[#6E7775]"
            }`}>
              <TrendIcon trend={trend} />
              {change > 0 ? "+" : ""}{change.toFixed(1)}
            </div>
          )}
        </div>
        {description && <p className="text-xs text-[#6E7775] mt-1">{description}</p>}
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage({ params }: PageProps) {
  const { org } = await params;

  const supabase = await createClient();
  const { data: { user: supabaseUser } } = await supabase.auth.getUser();
  if (!supabaseUser) redirect("/login");

  const organization = await db.query.organizations.findFirst({
    where: eq(organizations.slug, org),
    with: { brands: { where: eq(brands.active, true), limit: 10 } },
  });

  if (!organization) redirect("/app");

  const hasNoBrands = organization.brands.length === 0;

  // Pull latest snapshots for each brand
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const snapshots = organization.brands.length > 0
    ? await db.query.visibilitySnapshots.findMany({
        where: and(
          eq(visibilitySnapshots.brandId, organization.brands[0].id),
          gte(visibilitySnapshots.date, sevenDaysAgo)
        ),
        orderBy: [desc(visibilitySnapshots.date)],
        limit: 2,
      })
    : [];

  const latest = snapshots[0];
  const previous = snapshots[1];

  const visibilityScore = latest?.aiVisibilityScore ?? null;
  const scoreDelta = latest && previous ? (latest.aiVisibilityScore ?? 0) - (previous.aiVisibilityScore ?? 0) : null;
  const mentionRate = latest?.mentionRate ?? null;
  const shareOfVoice = latest?.shareOfVoice ?? null;
  const recRate = latest?.recommendationRate ?? null;

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">{organization.name}</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">AI Visibility Dashboard</p>
        </div>
        <Button asChild size="sm">
          <Link href={`/app/${org}/brands`}>
            <Plus className="h-3.5 w-3.5" />
            Add brand
          </Link>
        </Button>
      </div>

      {hasNoBrands ? (
        /* Empty state */
        <Card className="border-dashed">
          <CardContent className="py-12 flex flex-col items-center gap-4 text-center">
            <div className="h-10 w-10 rounded bg-[#E8F8F9] flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-[#0B6E88]" />
            </div>
            <div>
              <p className="text-sm font-medium text-[#1E2426]">No brands yet</p>
              <p className="text-xs text-[#6E7775] mt-1 max-w-xs">
                Add your first brand to start tracking how AI describes you across ChatGPT, Claude, Gemini, and Perplexity.
              </p>
            </div>
            <Button asChild size="sm">
              <Link href={`/app/${org}/brands`}>
                <Plus className="h-3.5 w-3.5" />
                Add first brand
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Metrics grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              label="AI Visibility Score"
              value={visibilityScore !== null ? formatScore(visibilityScore) : "—"}
              change={scoreDelta ?? undefined}
              description="0–100 composite score"
            />
            <MetricCard
              label="Share of AI Voice"
              value={shareOfVoice !== null ? formatPercent(shareOfVoice * 100) : "—"}
              description="Of relevant AI answers"
            />
            <MetricCard
              label="Mention rate"
              value={mentionRate !== null ? formatPercent(mentionRate * 100) : "—"}
              description="Across all tracked prompts"
            />
            <MetricCard
              label="Recommendation rate"
              value={recRate !== null ? formatPercent(recRate * 100) : "—"}
              description="Actively recommended"
            />
          </div>

          {/* Brands list */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#1E2426]">Tracked brands</h2>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/app/${org}/brands`}>
                  View all <ArrowRight className="h-3 w-3 ml-1" />
                </Link>
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {organization.brands.map((brand) => (
                <Link
                  key={brand.id}
                  href={`/app/${org}/brands/${brand.id}`}
                  className="flex items-center justify-between p-4 bg-white border border-[#D8D3CD] rounded hover:border-[#1E2426] transition-colors group"
                >
                  <div>
                    <p className="text-sm font-medium text-[#1E2426]">{brand.name}</p>
                    <p className="text-xs text-[#6E7775] mt-0.5">{brand.websiteUrl}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="muted">{brand.primaryCategory ?? "Uncategorized"}</Badge>
                    <ArrowRight className="h-3.5 w-3.5 text-[#D8D3CD] group-hover:text-[#1E2426] transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
