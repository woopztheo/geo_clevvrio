"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Play,
  ChevronRight,
  X,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import { format } from "date-fns";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Kpis {
  aiVisibilityScore: number | null;
  mentionRate: number | null;
  recommendationRate: number | null;
  shareOfVoice: number | null;
  avgRank: number | null;
  bestRank: number | null;
  pctTop3: number | null;
  pctAbsent: number | null;
  samplesAnalyzed: number;
  mentionRateDelta: number | null;
  recRateDelta: number | null;
  sovDelta: number | null;
  scoreDelta: number | null;
}

interface ScoreBreakdown {
  total: number;
  mentionRateComponent: number;
  recRateComponent: number;
  rankComponent: number;
  sentimentComponent: number;
  stabilityComponent: number;
  mentionRate: number;
  recRate: number;
  avgRank: number | null;
}

interface CompetitorRow {
  id: string;
  name: string;
  domain: string | null;
  mentionRate: number;
  shareOfVoice: number;
  avgRank: number | null;
  mentionRateDelta: number | null;
  trend: string;
}

interface SnapshotPoint {
  date: string;
  score: number | null;
  mentionRate: number | null;
  shareOfVoice: number | null;
  recRate?: number | null;
}

interface CompSnapshotSeries {
  competitorId: string;
  competitorName: string;
  data: { date: string; mentionRate: number; shareOfVoice: number }[];
}

interface TopSource {
  domain: string;
  sourceType: string;
  appearanceCount: number;
  brandAppearanceCount: number;
  competitorAppearanceCount: number;
}

interface TopPrompt {
  promptId: string;
  text: string;
  intentType: string | null;
  mentionRate: number;
  avgRank: number | null;
  topCompetitor: string | null;
  mentionRateDelta: number | null;
}

interface RecentRun {
  runId: string;
  promptText: string;
  model: string | null;
  providerKey: string | null;
  executionCountry: string | null;
  brandMentioned: boolean;
  brandRank: number | null;
  brandRecommended: boolean;
  competitorsMentionedJson: string[] | null;
  sourceDomainsJson: string[] | null;
  sentiment: string | null;
  createdAt: string;
  rawAnswer: string | null;
}

interface TrendEvent {
  id: string;
  eventType: string;
  severity: string;
  title: string;
  description: string | null;
  date: string;
}

interface OverviewData {
  kpis: Kpis;
  scoreBreakdown: ScoreBreakdown | null;
  competitorCount: number;
  competitors: CompetitorRow[];
  snapshots: SnapshotPoint[];
  events: TrendEvent[];
  aio: { total: number; presenceRate: number | null; brandRate: number | null };
  openGapCount: number;
  competitorSnapshotSeries: CompSnapshotSeries[];
  topSources: TopSource[];
  topPrompts: TopPrompt[];
  recentRuns: RecentRun[];
}

// ─── Formatters ───────────────────────────────────────────────────────────────

function pct(v: number | null | undefined, decimals = 1): string {
  if (v == null) return "—";
  return `${(v * 100).toFixed(decimals)}%`;
}

function fmtRank(v: number | null | undefined): string {
  if (v == null) return "—";
  return `#${v.toFixed(1)}`;
}

function fmtDate(d: string | Date): string {
  try {
    return format(new Date(d), "dd.MM");
  } catch {
    return "—";
  }
}

function fmtDateTime(d: string | Date): string {
  try {
    return format(new Date(d), "dd.MM HH:mm");
  } catch {
    return "—";
  }
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Delta({
  v,
  invert = false,
}: {
  v: number | null;
  invert?: boolean;
}) {
  if (v == null) return <span className="text-[10px] text-[#6E7775]">—</span>;
  const pp = (Math.abs(v) * 100).toFixed(1);
  if (Math.abs(v) < 0.005)
    return (
      <span className="flex items-center gap-0.5 text-[10px] text-[#6E7775]">
        <Minus className="h-2.5 w-2.5" />
        flat
      </span>
    );
  const positive = invert ? v < 0 : v > 0;
  const sign = v > 0 ? "+" : "";
  if (positive)
    return (
      <span className="flex items-center gap-0.5 text-[10px] text-[#1A7F5A]">
        <TrendingUp className="h-2.5 w-2.5" />
        {sign}{pp}pp
      </span>
    );
  return (
    <span className="flex items-center gap-0.5 text-[10px] text-[#C0392B]">
      <TrendingDown className="h-2.5 w-2.5" />
      {sign}{pp}pp
    </span>
  );
}

// Tiny SVG sparkline (no recharts, just a path)
function Sparkline({
  data,
  color = "#1A7F5A",
}: {
  data: number[];
  color?: string;
}) {
  if (!data.length || data.every((d) => d === 0)) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 64;
  const h = 24;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  });
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function KpiCard({
  label,
  value,
  sub,
  delta,
  invertDelta,
  sparkData,
  sparkColor,
}: {
  label: string;
  value: string;
  sub?: string;
  delta?: number | null;
  invertDelta?: boolean;
  sparkData?: number[];
  sparkColor?: string;
}) {
  return (
    <div className="bg-white border border-[#D8D3CD] rounded p-3 flex flex-col gap-1 min-w-0">
      <p className="text-[9px] text-[#6E7775] uppercase tracking-wider truncate">
        {label}
      </p>
      <div className="flex items-end justify-between gap-1">
        <p className="text-xl font-semibold text-[#1E2426] tabular-nums leading-none">
          {value}
        </p>
        {sparkData && sparkData.length > 1 && (
          <Sparkline data={sparkData} color={sparkColor} />
        )}
      </div>
      <div className="flex items-center justify-between">
        {delta !== undefined ? (
          <Delta v={delta ?? null} invert={invertDelta} />
        ) : (
          <span />
        )}
        {sub && (
          <p className="text-[9px] text-[#6E7775] truncate ml-1 text-right">
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}

const SOURCE_TYPE_COLORS: Record<string, string> = {
  own: "bg-[#1A7F5A] text-white",
  own_domain: "bg-[#1A7F5A] text-white",
  competitor: "bg-[#C0392B] text-white",
  directory: "bg-[#B05E00] text-white",
  ugc: "bg-[#6E7775] text-white",
  news: "bg-[#1E2426] text-white",
  review: "bg-purple-700 text-white",
  corporate: "bg-blue-700 text-white",
  unknown: "bg-[#D8D3CD] text-[#1E2426]",
};

function SourceTypeBadge({ type }: { type: string }) {
  const cls =
    SOURCE_TYPE_COLORS[type.toLowerCase()] ??
    SOURCE_TYPE_COLORS.unknown;
  return (
    <span
      className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-medium uppercase tracking-wide ${cls}`}
    >
      {type}
    </span>
  );
}

function SentimentBadge({ s }: { s: string | null }) {
  if (!s) return <span className="text-[10px] text-[#6E7775]">—</span>;
  const map: Record<string, string> = {
    positive: "text-[#1A7F5A]",
    neutral: "text-[#6E7775]",
    mixed: "text-[#B05E00]",
    negative: "text-[#C0392B]",
  };
  return (
    <span className={`text-[10px] font-medium ${map[s] ?? "text-[#6E7775]"}`}>
      {s}
    </span>
  );
}

// Compact filter select
function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <Select.Root value={value} onValueChange={onChange}>
      <Select.Trigger className="flex items-center gap-1 border border-[#D8D3CD] rounded px-2 py-1 text-[10px] text-[#1E2426] bg-white hover:bg-[#E8E4DF] transition-colors outline-none">
        <span className="text-[#6E7775]">{label}:</span>
        <Select.Value />
        <Select.Icon>
          <ChevronRight className="h-2.5 w-2.5 rotate-90 text-[#6E7775]" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="z-50 bg-white border border-[#D8D3CD] rounded shadow-lg py-1 text-[11px]">
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item
                key={o.value}
                value={o.value}
                className="px-3 py-1.5 cursor-pointer hover:bg-[#E8E4DF] text-[#1E2426] outline-none"
              >
                <Select.ItemText>{o.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

// Horizontal SOV bar for competitor table
function SovBar({ value, max }: { value: number; max: number }) {
  const pctWidth = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#D8D3CD] rounded-full"
          style={{ width: `${pctWidth}%` }}
        />
      </div>
      <span className="text-[10px] tabular-nums text-[#6E7775]">
        {pct(value)}
      </span>
    </div>
  );
}

// ─── Compact table wrapper ────────────────────────────────────────────────────

function TablePanel({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[#D8D3CD] flex items-center justify-between">
        <p className="text-[11px] font-semibold text-[#1E2426] uppercase tracking-wide">
          {title}
        </p>
        {href && (
          <Link
            href={href}
            className="text-[10px] text-[#6E7775] hover:text-[#1E2426] flex items-center gap-0.5 transition-colors"
          >
            Alle <ChevronRight className="h-3 w-3" />
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

// ─── Chart colour palette for competitors ────────────────────────────────────

const COMP_COLORS = [
  "#9CA3AF",
  "#6B7280",
  "#4B5563",
  "#D1D5DB",
  "#374151",
];

// ─── Run evidence drawer ─────────────────────────────────────────────────────

function RunDrawer({
  run,
  onClose,
}: {
  run: RecentRun | null;
  onClose: () => void;
}) {
  if (!run) return null;
  return (
    <Dialog.Root open={!!run} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/30 z-40" />
        <Dialog.Content className="fixed right-0 top-0 bottom-0 w-[480px] bg-white border-l border-[#D8D3CD] z-50 flex flex-col shadow-xl">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#D8D3CD]">
            <Dialog.Title className="text-xs font-semibold text-[#1E2426]">
              Svar-detaljer
            </Dialog.Title>
            <button
              onClick={onClose}
              className="text-[#6E7775] hover:text-[#1E2426] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
            {/* Meta row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-0.5">
                  Modell
                </p>
                <p className="text-xs text-[#1E2426] font-mono">
                  {run.model ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-0.5">
                  Tidspunkt
                </p>
                <p className="text-xs text-[#1E2426]">
                  {fmtDateTime(run.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-0.5">
                  Land
                </p>
                <p className="text-xs text-[#1E2426]">
                  {run.executionCountry ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-0.5">
                  Sentiment
                </p>
                <SentimentBadge s={run.sentiment} />
              </div>
            </div>

            {/* Analysis badges */}
            <div className="flex gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                  run.brandMentioned
                    ? "bg-[#1A7F5A] text-white"
                    : "bg-[#C0392B] text-white"
                }`}
              >
                {run.brandMentioned ? "Nevnt" : "Ikke nevnt"}
              </span>
              {run.brandRank != null && (
                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#1E2426] text-white">
                  Rang #{run.brandRank}
                </span>
              )}
              {run.brandRecommended && (
                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#B05E00] text-white">
                  Anbefalt
                </span>
              )}
            </div>

            {/* Prompt */}
            <div>
              <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">
                Søkefrase
              </p>
              <p className="text-xs text-[#1E2426] leading-relaxed bg-[#F5F2EE] rounded p-2 font-mono">
                {run.promptText || "—"}
              </p>
            </div>

            {/* Competitors */}
            {run.competitorsMentionedJson &&
              run.competitorsMentionedJson.length > 0 && (
                <div>
                  <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">
                    Konkurrenter nevnt
                  </p>
                  <p className="text-xs text-[#1E2426]">
                    {run.competitorsMentionedJson.join(", ")}
                  </p>
                </div>
              )}

            {/* Sources */}
            {run.sourceDomainsJson && run.sourceDomainsJson.length > 0 && (
              <div>
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">
                  Kildedomener
                </p>
                <div className="flex flex-wrap gap-1">
                  {run.sourceDomainsJson.map((d) => (
                    <span
                      key={d}
                      className="text-[9px] bg-[#F5F2EE] border border-[#D8D3CD] rounded px-1.5 py-0.5 text-[#1E2426] font-mono"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Raw answer */}
            <div className="flex-1">
              <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">
                Råsvar
              </p>
              <pre className="text-[10px] text-[#1E2426] font-mono leading-relaxed whitespace-pre-wrap bg-[#F5F2EE] rounded p-3 overflow-y-auto max-h-96">
                {run.rawAnswer || "Ingen rådata."}
              </pre>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

const MODEL_OPTIONS = [
  { value: "all", label: "Alle" },
  { value: "openai", label: "ChatGPT" },
  { value: "anthropic", label: "Claude" },
  { value: "gemini", label: "Gemini" },
  { value: "perplexity", label: "Perplexity" },
  { value: "meta", label: "Llama" },
];

const LOCATION_OPTIONS = [
  { value: "all", label: "Alle" },
  { value: "no", label: "Norge" },
  { value: "oslo", label: "Oslo" },
  { value: "bergen", label: "Bergen" },
  { value: "trondheim", label: "Trondheim" },
  { value: "stavanger", label: "Stavanger" },
];

const INTENT_OPTIONS = [
  { value: "all", label: "Alle" },
  { value: "discovery", label: "Discovery" },
  { value: "pricing_value", label: "Pricing" },
  { value: "comparison", label: "Comparison" },
  { value: "problem_based", label: "Problem" },
  { value: "buyer_intent", label: "Commercial" },
  { value: "brand_specific", label: "Brand-agnostic" },
  { value: "feature_specific", label: "Technical" },
];

const SOURCE_TYPE_OPTIONS = [
  { value: "all", label: "Alle" },
  { value: "own_domain", label: "Eget domene" },
  { value: "competitor", label: "Konkurrent" },
  { value: "directory", label: "Directory" },
  { value: "ugc", label: "UGC" },
  { value: "news", label: "News" },
  { value: "review", label: "Review" },
  { value: "corporate", label: "Corporate" },
];

export default function BrandOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [data, setData] = React.useState<OverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [days, setDays] = React.useState(30);
  const [selectedRun, setSelectedRun] = React.useState<RecentRun | null>(null);

  // Filters (stored in state, passed as query params for future use)
  const [modelFilter, setModelFilter] = React.useState("all");
  const [locationFilter, setLocationFilter] = React.useState("all");
  const [intentFilter, setIntentFilter] = React.useState("all");
  const [sourceTypeFilter, setSourceTypeFilter] = React.useState("all");

  React.useEffect(() => {
    setLoading(true);
    setError(false);
    const qs = new URLSearchParams({
      days: String(days),
      model: modelFilter,
      location: locationFilter,
      intent: intentFilter,
      sourceType: sourceTypeFilter,
    });
    fetch(`/api/organizations/${org}/brands/${brandId}/analytics/overview?${qs}`)
      .then((r) => {
        if (!r.ok) throw new Error("fetch failed");
        return r.json();
      })
      .then((j) => {
        setData(j);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, [org, brandId, days, modelFilter, locationFilter, intentFilter, sourceTypeFilter]);

  if (loading) {
    return (
      <div className="text-[11px] text-[#6E7775] py-10 font-mono tracking-wide">
        Laster...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="text-[11px] text-[#C0392B] py-10">
        Kunne ikke laste analytics.
      </div>
    );
  }

  const {
    kpis,
    scoreBreakdown,
    competitorCount,
    competitors,
    snapshots,
    events,
    aio,
    openGapCount,
    competitorSnapshotSeries,
    topSources,
    topPrompts,
    recentRuns,
  } = data;

  // Build chart data: merge brand snapshots + competitor snapshots by date
  const dateSet = new Set<string>();
  snapshots.forEach((s) => dateSet.add(String(s.date).slice(0, 10)));
  competitorSnapshotSeries.forEach((cs) =>
    cs.data.forEach((d) => dateSet.add(String(d.date).slice(0, 10)))
  );
  const sortedDates = Array.from(dateSet).sort();

  const snapshotByDate = Object.fromEntries(
    snapshots.map((s) => [String(s.date).slice(0, 10), s])
  );

  const compDataByDate: Record<
    string,
    Record<string, number>
  > = {};
  for (const cs of competitorSnapshotSeries) {
    for (const d of cs.data) {
      const k = String(d.date).slice(0, 10);
      if (!compDataByDate[k]) compDataByDate[k] = {};
      compDataByDate[k][cs.competitorName] = d.mentionRate;
    }
  }

  const chartData = sortedDates.map((date) => {
    const snap = snapshotByDate[date];
    const compRow = compDataByDate[date] ?? {};
    return {
      date: fmtDate(date),
      Brand: snap?.mentionRate != null ? +(snap.mentionRate * 100).toFixed(1) : null,
      ...Object.fromEntries(
        Object.entries(compRow).map(([k, v]) => [k, +(v * 100).toFixed(1)])
      ),
    };
  });

  // SOV stacked bar data
  const sovTotal =
    (kpis.shareOfVoice ?? 0) +
    competitors.reduce((a, c) => a + c.shareOfVoice, 0);
  const sovBarItems = [
    { name: "Brand", value: kpis.shareOfVoice ?? 0, color: "#1A7F5A" },
    ...competitors.slice(0, 7).map((c, i) => ({
      name: c.name,
      value: c.shareOfVoice,
      color: COMP_COLORS[i] ?? "#9CA3AF",
    })),
  ];

  // Source influence score
  const totalAppearances = topSources.reduce(
    (a, s) => a + s.appearanceCount,
    0
  );
  const totalBrand = topSources.reduce(
    (a, s) => a + s.brandAppearanceCount,
    0
  );
  const sourceInfluenceScore =
    totalAppearances > 0 ? totalBrand / totalAppearances : null;

  // Max SOV for competitor table bar
  const maxSov = Math.max(
    kpis.shareOfVoice ?? 0,
    ...competitors.map((c) => c.shareOfVoice)
  );

  // Sparkline data from snapshots
  const sparkMentionRate = snapshots
    .map((s) => s.mentionRate ?? 0)
    .slice(-12);
  const sparkSov = snapshots.map((s) => s.shareOfVoice ?? 0).slice(-12);
  const sparkScore = snapshots.map((s) => s.score ?? 0).slice(-12);
  const sparkRecRate = snapshots.map((s) => s.recRate ?? 0).slice(-12);

  return (
    <div className="flex flex-col gap-5 pb-12" style={{ fontFamily: "IBM Plex Mono, monospace" }}>
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold text-[#1E2426] uppercase tracking-wide">
            AI Visibility
          </h1>
          <div className="flex border border-[#D8D3CD] rounded overflow-hidden text-[10px]">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-2.5 py-1 transition-colors ${
                  days === d
                    ? "bg-[#1E2426] text-white"
                    : "text-[#6E7775] hover:bg-[#E8E4DF]"
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
        <Link
          href={`/app/${org}/brands/${brandId}/runs`}
          className="flex items-center gap-1.5 bg-[#1E2426] text-white text-[10px] px-3 py-1.5 rounded hover:bg-black transition-colors"
        >
          <Play className="h-3 w-3" />
          Kjør prompts
        </Link>
      </div>

      {/* ── Global filter bar ────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        <FilterSelect
          label="Modell"
          value={modelFilter}
          options={MODEL_OPTIONS}
          onChange={setModelFilter}
        />
        <FilterSelect
          label="Lokasjon"
          value={locationFilter}
          options={LOCATION_OPTIONS}
          onChange={setLocationFilter}
        />
        <FilterSelect
          label="Intent"
          value={intentFilter}
          options={INTENT_OPTIONS}
          onChange={setIntentFilter}
        />
        <FilterSelect
          label="Kildetype"
          value={sourceTypeFilter}
          options={SOURCE_TYPE_OPTIONS}
          onChange={setSourceTypeFilter}
        />
      </div>

      {/* ── KPI strip (8 cards) ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 xl:grid-cols-8 gap-2">
        <KpiCard
          label="AI Visibility Score"
          value={kpis.aiVisibilityScore != null ? String(Math.round(kpis.aiVisibilityScore)) : "—"}
          sub="/ 100"
          delta={kpis.scoreDelta != null ? kpis.scoreDelta / 100 : null}
          sparkData={sparkScore}
          sparkColor="#1E2426"
        />
        <KpiCard
          label="Mention Rate"
          value={pct(kpis.mentionRate)}
          sub={`${kpis.samplesAnalyzed} samples`}
          delta={kpis.mentionRateDelta}
          sparkData={sparkMentionRate}
          sparkColor="#1A7F5A"
        />
        <KpiCard
          label="Share of AI Voice"
          value={pct(kpis.shareOfVoice)}
          sub={competitors.length === 0 ? "ingen konkurrenter" : undefined}
          delta={kpis.sovDelta}
          sparkData={sparkSov}
          sparkColor="#1A7F5A"
        />
        <KpiCard
          label="Rec Rate"
          value={pct(kpis.recommendationRate)}
          sub="av mentions"
          delta={kpis.recRateDelta}
          sparkData={sparkRecRate}
          sparkColor="#B05E00"
        />
        <KpiCard
          label="Avg Rank"
          value={fmtRank(kpis.avgRank)}
          sub={kpis.bestRank != null ? `best #${kpis.bestRank}` : undefined}
          delta={
            kpis.mentionRateDelta != null
              ? null
              : null
          }
          invertDelta
        />
        <KpiCard
          label="Top 3 Rate"
          value={pct(kpis.pctTop3)}
          sub="#1–3 plasseringer"
        />
        <KpiCard
          label="Google AIO"
          value={aio.presenceRate != null ? pct(aio.presenceRate) : "—"}
          sub={`${aio.total} skans`}
        />
        <KpiCard
          label="Source Influence"
          value={sourceInfluenceScore != null ? pct(sourceInfluenceScore) : "—"}
          sub={`${totalBrand}/${totalAppearances} treff`}
        />
      </div>

      {/* ── Score breakdown ──────────────────────────────────────────────────── */}
      {scoreBreakdown && (
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-semibold text-[#1E2426] uppercase tracking-wide">
              Score breakdown — {scoreBreakdown.total}/100
            </p>
            <p className="text-[9px] text-[#6E7775]">
              sammensatt indeks
            </p>
          </div>
          <div className="grid grid-cols-5 gap-4">
            {[
              {
                label: "Mention rate",
                value: scoreBreakdown.mentionRateComponent,
                max: 40,
              },
              {
                label: "Rec rate",
                value: scoreBreakdown.recRateComponent,
                max: 35,
              },
              {
                label: "Posisjon",
                value: scoreBreakdown.rankComponent,
                max: 20,
              },
              {
                label: "Sentiment",
                value: scoreBreakdown.sentimentComponent,
                max: 10,
              },
              {
                label: "Stabilitet",
                value: scoreBreakdown.stabilityComponent,
                max: 5,
              },
            ].map((c) => (
              <div key={c.label}>
                <p className="text-[9px] text-[#6E7775] mb-1">{c.label}</p>
                <div className="h-1 bg-[#F5F2EE] rounded-full overflow-hidden mb-1">
                  <div
                    className="h-full bg-[#1E2426] rounded-full transition-all"
                    style={{ width: `${(c.value / c.max) * 100}%` }}
                  />
                </div>
                <p className="text-xs font-semibold text-[#1E2426] tabular-nums">
                  {c.value.toFixed(1)}
                  <span className="text-[9px] font-normal text-[#6E7775]">
                    /{c.max}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Main charts row ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-4">
        {/* Panel A: Visibility over time */}
        <div className="col-span-2 bg-white border border-[#D8D3CD] rounded p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-semibold text-[#1E2426] uppercase tracking-wide">
              Synlighet over tid
            </p>
            <p className="text-[9px] text-[#6E7775]">mention rate %</p>
          </div>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart
                data={chartData}
                margin={{ top: 2, right: 4, left: -20, bottom: 0 }}
              >
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 9, fill: "#6E7775", fontFamily: "IBM Plex Mono" }}
                  tickLine={false}
                  axisLine={{ stroke: "#D8D3CD" }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 9, fill: "#6E7775", fontFamily: "IBM Plex Mono" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                  domain={[0, 100]}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 10,
                    fontFamily: "IBM Plex Mono",
                    border: "1px solid #D8D3CD",
                    borderRadius: 4,
                    background: "#fff",
                    color: "#1E2426",
                  }}
                  formatter={(value: unknown) => [value != null ? `${Number(value).toFixed(1)}%` : "—"]}
                />
                <Legend
                  wrapperStyle={{ fontSize: 9, fontFamily: "IBM Plex Mono" }}
                />
                <Line
                  type="monotone"
                  dataKey="Brand"
                  stroke="#1A7F5A"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                {competitorSnapshotSeries.map((cs, i) => (
                  <Line
                    key={cs.competitorId}
                    type="monotone"
                    dataKey={cs.competitorName}
                    stroke={COMP_COLORS[i] ?? "#9CA3AF"}
                    strokeWidth={1}
                    dot={false}
                    connectNulls
                    strokeDasharray="3 3"
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[180px] flex items-center justify-center text-[10px] text-[#6E7775]">
              Ingen snapshot-data for valgt periode.
            </div>
          )}
        </div>

        {/* Panel B: Share of AI Voice */}
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] font-semibold text-[#1E2426] uppercase tracking-wide">
              Share of AI Voice
            </p>
            <p className="text-[9px] text-[#6E7775]">
              {pct(kpis.shareOfVoice)} brand
            </p>
          </div>
          {sovTotal > 0 ? (
            <div className="flex flex-col gap-2">
              {/* Stacked bar */}
              <div className="flex h-5 rounded overflow-hidden w-full">
                {sovBarItems.map((item) => (
                  <div
                    key={item.name}
                    style={{
                      width: `${(item.value / sovTotal) * 100}%`,
                      backgroundColor: item.color,
                    }}
                    title={`${item.name}: ${pct(item.value)}`}
                  />
                ))}
              </div>
              {/* Legend */}
              <div className="flex flex-col gap-1 mt-1">
                {sovBarItems.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-2 h-2 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-[9px] text-[#1E2426] truncate max-w-[100px]">
                        {item.name}
                      </span>
                    </div>
                    <span className="text-[9px] tabular-nums text-[#6E7775]">
                      {pct(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-20 flex items-center justify-center text-[10px] text-[#6E7775]">
              Ingen SOV-data ennå.
            </div>
          )}
        </div>
      </div>

      {/* ── Competitor leaderboard + Prompt table side-by-side ──────────────── */}
      <div className="grid grid-cols-2 gap-4">
        {/* Competitor leaderboard */}
        <TablePanel
          title="Konkurrenter"
          href={`/app/${org}/brands/${brandId}/competitors`}
        >
          <table className="w-full text-[10px]">
            <thead>
              <tr className="border-b border-[#F5F2EE]">
                <th className="text-left px-4 py-2 text-[#6E7775] font-normal w-6">#</th>
                <th className="text-left px-2 py-2 text-[#6E7775] font-normal">Konkurrent</th>
                <th className="text-left px-2 py-2 text-[#6E7775] font-normal">SOV</th>
                <th className="text-right px-2 py-2 text-[#6E7775] font-normal">Mention</th>
                <th className="text-right px-4 py-2 text-[#6E7775] font-normal">Rang</th>
              </tr>
            </thead>
            <tbody>
              {/* Brand row */}
              <tr className="border-b border-[#F5F2EE] bg-[#F5FBF8]">
                <td className="px-4 py-2 text-[#1A7F5A] font-semibold">—</td>
                <td className="px-2 py-2 text-[#1A7F5A] font-semibold truncate max-w-[100px]">
                  Brand (deg)
                </td>
                <td className="px-2 py-2">
                  <SovBar value={kpis.shareOfVoice ?? 0} max={maxSov} />
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-[#1A7F5A] font-semibold">
                  {pct(kpis.mentionRate)}
                </td>
                <td className="px-4 py-2 text-right tabular-nums text-[#6E7775]">
                  {fmtRank(kpis.avgRank)}
                </td>
              </tr>
              {competitors.slice(0, 7).map((c, i) => (
                <tr
                  key={c.id}
                  className="border-b border-[#F5F2EE] hover:bg-[#E8E4DF] transition-colors"
                >
                  <td className="px-4 py-2 text-[#6E7775]">{i + 1}</td>
                  <td className="px-2 py-2 text-[#1E2426] truncate max-w-[100px]">
                    {c.name}
                  </td>
                  <td className="px-2 py-2">
                    <SovBar value={c.shareOfVoice} max={maxSov} />
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#6E7775]">
                    <div className="flex flex-col items-end">
                      <span>{pct(c.mentionRate)}</span>
                      <Delta v={c.mentionRateDelta} />
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-[#6E7775]">
                    {fmtRank(c.avgRank)}
                  </td>
                </tr>
              ))}
              {competitors.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-4 text-center text-[#6E7775]"
                  >
                    Ingen konkurrenter ennå.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TablePanel>

        {/* Top prompts */}
        <TablePanel
          title="Topp søkefraser"
          href={`/app/${org}/brands/${brandId}/prompts`}
        >
          <table className="w-full text-[10px]">
            <thead>
              <tr className="border-b border-[#F5F2EE]">
                <th className="text-left px-4 py-2 text-[#6E7775] font-normal">Frase</th>
                <th className="text-left px-2 py-2 text-[#6E7775] font-normal">Intent</th>
                <th className="text-right px-2 py-2 text-[#6E7775] font-normal">Mention</th>
                <th className="text-right px-2 py-2 text-[#6E7775] font-normal">Rang</th>
                <th className="text-right px-4 py-2 text-[#6E7775] font-normal">Δ</th>
              </tr>
            </thead>
            <tbody>
              {topPrompts.map((p) => (
                <tr
                  key={p.promptId}
                  className="border-b border-[#F5F2EE] hover:bg-[#E8E4DF] transition-colors cursor-pointer"
                  onClick={() =>
                    router.push(`/app/${org}/brands/${brandId}/prompts`)
                  }
                >
                  <td className="px-4 py-2 text-[#1E2426] max-w-[140px]">
                    <p className="truncate">{p.text}</p>
                    {p.topCompetitor && (
                      <p className="text-[#6E7775] truncate">
                        top: {p.topCompetitor}
                      </p>
                    )}
                  </td>
                  <td className="px-2 py-2 text-[#6E7775]">
                    {p.intentType ? (
                      <span className="bg-[#F5F2EE] px-1 py-0.5 rounded text-[8px]">
                        {p.intentType.replace(/_/g, " ")}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-[#1E2426]">{pct(p.mentionRate)}</span>
                      <div className="w-12 h-1 bg-[#F5F2EE] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1A7F5A] rounded-full"
                          style={{ width: `${p.mentionRate * 100}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#6E7775]">
                    {fmtRank(p.avgRank)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Delta v={p.mentionRateDelta} />
                  </td>
                </tr>
              ))}
              {topPrompts.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-4 text-center text-[#6E7775]"
                  >
                    Ingen prompt-data ennå.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TablePanel>
      </div>

      {/* ── Source intelligence ──────────────────────────────────────────────── */}
      <TablePanel
        title="Kildedomener"
        href={`/app/${org}/brands/${brandId}/sources`}
      >
        <table className="w-full text-[10px]">
          <thead>
            <tr className="border-b border-[#F5F2EE]">
              <th className="text-left px-4 py-2 text-[#6E7775] font-normal">Domene</th>
              <th className="text-left px-2 py-2 text-[#6E7775] font-normal">Type</th>
              <th className="text-right px-2 py-2 text-[#6E7775] font-normal">Treff</th>
              <th className="text-right px-2 py-2 text-[#6E7775] font-normal">Brand</th>
              <th className="text-right px-2 py-2 text-[#6E7775] font-normal">Konkurrent</th>
              <th className="text-left px-4 py-2 text-[#6E7775] font-normal">B/K</th>
            </tr>
          </thead>
          <tbody>
            {topSources.map((s) => {
              const total = s.brandAppearanceCount + s.competitorAppearanceCount;
              const brandPct = total > 0 ? s.brandAppearanceCount / total : 0;
              return (
                <tr
                  key={s.domain}
                  className="border-b border-[#F5F2EE] hover:bg-[#E8E4DF] transition-colors"
                >
                  <td className="px-4 py-2 text-[#1E2426] font-mono">
                    {s.domain}
                  </td>
                  <td className="px-2 py-2">
                    <SourceTypeBadge type={s.sourceType} />
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#6E7775]">
                    {s.appearanceCount}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#1A7F5A]">
                    {s.brandAppearanceCount}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-[#C0392B]">
                    {s.competitorAppearanceCount}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-1">
                      <div className="w-16 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden flex">
                        <div
                          className="h-full bg-[#1A7F5A]"
                          style={{ width: `${brandPct * 100}%` }}
                        />
                        <div
                          className="h-full bg-[#C0392B]"
                          style={{ width: `${(1 - brandPct) * 100}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-[#6E7775]">
                        {total > 0 ? `${Math.round(brandPct * 100)}%` : "—"}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {topSources.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-4 text-center text-[#6E7775]"
                >
                  Ingen kildedata ennå.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TablePanel>

      {/* ── Recent evidence ──────────────────────────────────────────────────── */}
      <TablePanel
        title="Ferske svar"
        href={`/app/${org}/brands/${brandId}/runs`}
      >
        <table className="w-full text-[10px]">
          <thead>
            <tr className="border-b border-[#F5F2EE]">
              <th className="text-left px-4 py-2 text-[#6E7775] font-normal">Tidspunkt</th>
              <th className="text-left px-2 py-2 text-[#6E7775] font-normal">Søkefrase</th>
              <th className="text-left px-2 py-2 text-[#6E7775] font-normal">Modell</th>
              <th className="text-left px-2 py-2 text-[#6E7775] font-normal">Land</th>
              <th className="text-center px-2 py-2 text-[#6E7775] font-normal">Nevnt</th>
              <th className="text-right px-2 py-2 text-[#6E7775] font-normal">Rang</th>
              <th className="text-left px-2 py-2 text-[#6E7775] font-normal">Sentiment</th>
              <th className="px-4 py-2 w-6" />
            </tr>
          </thead>
          <tbody>
            {recentRuns.map((r) => (
              <tr
                key={r.runId}
                className="border-b border-[#F5F2EE] hover:bg-[#E8E4DF] transition-colors cursor-pointer"
                onClick={() => setSelectedRun(r)}
              >
                <td className="px-4 py-2 tabular-nums text-[#6E7775] whitespace-nowrap">
                  {fmtDateTime(r.createdAt)}
                </td>
                <td className="px-2 py-2 text-[#1E2426] max-w-[160px]">
                  <p className="truncate">{r.promptText || "—"}</p>
                </td>
                <td className="px-2 py-2 text-[#6E7775] font-mono whitespace-nowrap">
                  {r.model ? r.model.split("/").pop() : "—"}
                </td>
                <td className="px-2 py-2 text-[#6E7775] uppercase">
                  {r.executionCountry ?? "—"}
                </td>
                <td className="px-2 py-2 text-center">
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      r.brandMentioned ? "bg-[#1A7F5A]" : "bg-[#C0392B]"
                    }`}
                  />
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-[#6E7775]">
                  {r.brandRank != null ? `#${r.brandRank}` : "—"}
                </td>
                <td className="px-2 py-2">
                  <SentimentBadge s={r.sentiment} />
                </td>
                <td className="px-4 py-2 text-[#6E7775]">
                  <ChevronRight className="h-3 w-3" />
                </td>
              </tr>
            ))}
            {recentRuns.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-4 text-center text-[#6E7775]"
                >
                  Ingen fullførte kjøringer ennå.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </TablePanel>

      {/* ── Trend events (compact) ───────────────────────────────────────────── */}
      {events.length > 0 && (
        <TablePanel
          title="Siste endringer"
          href={`/app/${org}/brands/${brandId}/trends`}
        >
          <div className="divide-y divide-[#F5F2EE]">
            {events.slice(0, 5).map((ev) => {
              const sevColor: Record<string, string> = {
                high: "text-[#C0392B]",
                medium: "text-[#B05E00]",
                info: "text-[#6E7775]",
                low: "text-[#1A7F5A]",
              };
              return (
                <div
                  key={ev.id}
                  className="px-4 py-2.5 flex items-start gap-3"
                >
                  <span
                    className={`text-[9px] uppercase font-semibold tracking-wide mt-0.5 shrink-0 ${
                      sevColor[ev.severity] ?? sevColor.info
                    }`}
                  >
                    {ev.severity}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] text-[#1E2426] truncate">
                      {ev.title}
                    </p>
                    {ev.description && (
                      <p className="text-[9px] text-[#6E7775] truncate">
                        {ev.description}
                      </p>
                    )}
                  </div>
                  <span className="text-[9px] text-[#6E7775] shrink-0 tabular-nums">
                    {fmtDate(ev.date)}
                  </span>
                </div>
              );
            })}
          </div>
        </TablePanel>
      )}

      {/* ── Quick nav ────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: "Prompts", href: "prompts", desc: "Per-prompt KPIer" },
          {
            label: "Konkurrenter",
            href: "competitors",
            desc: `${competitorCount ?? competitors.length} sporet`,
          },
          {
            label: "Kilder",
            href: "sources",
            desc: "Domenesitering",
          },
          {
            label: "Gap-analyse",
            href: "gaps",
            desc: `${openGapCount} åpne muligheter`,
          },
          { label: "URLer", href: "urls", desc: "Side-nivå sitering" },
          {
            label: "Google AIO",
            href: "google-aio",
            desc: `${aio.total} skans · ${
              aio.presenceRate != null ? pct(aio.presenceRate) : "—"
            }`,
          },
          {
            label: "Modeller",
            href: "models",
            desc: "Per-modell breakdown",
          },
          {
            label: "Kjøringer",
            href: "runs",
            desc: "Råsvar og batches",
          },
        ].map((item) => (
          <Link
            key={item.href}
            href={`/app/${org}/brands/${brandId}/${item.href}`}
            className="bg-white border border-[#D8D3CD] rounded p-3 hover:border-[#1E2426] transition-colors group"
          >
            <p className="text-[10px] font-semibold text-[#1E2426] group-hover:underline">
              {item.label}
            </p>
            <p className="text-[9px] text-[#6E7775] mt-0.5">{item.desc}</p>
          </Link>
        ))}
      </div>

      {/* ── Run evidence drawer ──────────────────────────────────────────────── */}
      <RunDrawer
        run={selectedRun}
        onClose={() => setSelectedRun(null)}
      />
    </div>
  );
}
