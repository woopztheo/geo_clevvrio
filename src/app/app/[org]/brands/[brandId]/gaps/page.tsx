"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import {
  Loader2,
  AlertCircle,
  TrendingDown,
  ExternalLink,
  ChevronRight,
  Search,
  Filter,
} from "lucide-react";
import { format } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

interface GapRecord {
  id: string;
  gapType: string;
  domain: string;
  url: string | null;
  sourceType: string | null;
  opportunityScore: number;
  competitorCount: number;
  brandCount: number;
  affectedPromptsJson: string[];
  competitorsJson: string[];
  priority: string;
  status: string;
  createdAt: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const GAP_TYPE_LABEL: Record<string, string> = {
  source_gap: "Kilde-gap",
  url_gap: "URL-gap",
  aio_gap: "AI Overview-gap",
  ugc_gap: "Fellesskaps-gap",
  competitor_gap: "Konkurrent-gap",
  owned_domain_gap: "Eget domene-gap",
};

const GAP_TYPE_COLOR: Record<string, string> = {
  source_gap: "bg-blue-50 text-blue-700 border-blue-200",
  url_gap: "bg-teal-50 text-teal-700 border-teal-200",
  aio_gap: "bg-orange-50 text-orange-700 border-orange-200",
  ugc_gap: "bg-purple-50 text-purple-700 border-purple-200",
  competitor_gap: "bg-red-50 text-red-700 border-red-200",
  owned_domain_gap: "bg-green-50 text-green-700 border-green-200",
};

const SOURCE_LABEL: Record<string, string> = {
  review_site: "Review-side",
  ugc_community: "Fellesskap/UGC",
  marketplace_directory: "Markedsplass",
  own_domain: "Eget domene",
  news_media: "Nyheter/Media",
  competitor_domain: "Konkurrent",
  unknown: "Annet",
};

const PRIORITY_BADGE: Record<string, string> = {
  critical: "bg-[#F8D7DA] text-[#C0392B] border border-[#F5C2C7]",
  high: "bg-[#FFF3CD] text-[#B05E00] border border-[#FFE69C]",
  medium: "bg-blue-50 text-blue-700 border border-blue-200",
  low: "bg-[#F5F2EE] text-[#6E7775] border border-[#D8D3CD]",
};

const PRIORITY_LABEL: Record<string, string> = {
  critical: "Kritisk",
  high: "Høy",
  medium: "Middels",
  low: "Lav",
};

const STATUS_BADGE: Record<string, string> = {
  open: "bg-[#F5F2EE] text-[#6E7775] border border-[#D8D3CD]",
  in_progress: "bg-[#FFF3CD] text-[#B05E00] border border-[#FFE69C]",
  resolved: "bg-[#D1FAE5] text-[#1A7F5A] border border-[#A7F3D0]",
  closed: "bg-[#F5F2EE] text-[#6E7775] border border-[#D8D3CD]",
  ignored: "bg-[#F5F2EE] text-[#6E7775] border border-[#D8D3CD]",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Åpen",
  in_progress: "Under arbeid",
  resolved: "Løst",
  closed: "Lukket",
  ignored: "Ignorert",
};

const TAB_FILTERS: { value: string; label: string; gapType?: string }[] = [
  { value: "all", label: "Alle" },
  { value: "source_gap", label: "Kilde-gap", gapType: "source_gap" },
  { value: "url_gap", label: "URL-gap", gapType: "url_gap" },
  { value: "aio_gap", label: "AIO-gap", gapType: "aio_gap" },
  { value: "ugc_gap", label: "UGC-gap", gapType: "ugc_gap" },
  { value: "competitor_gap", label: "Konkurrent-gap", gapType: "competitor_gap" },
  { value: "owned_domain_gap", label: "Eget domene", gapType: "owned_domain_gap" },
];

type SortKey = "opportunityScore" | "competitorCount" | "affectedPromptsJson";

// ─── Sub-components ────────────────────────────────────────────────────────────

function GapScoreBar({ score }: { score: number }) {
  const color =
    score >= 70 ? "#C0392B" : score >= 40 ? "#B05E00" : "#1A7F5A";
  return (
    <div className="flex items-center gap-2">
      <div className="w-14 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden flex-shrink-0">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
      <span
        className="tabular-nums text-xs font-semibold"
        style={{ color }}
      >
        {Math.round(score)}
      </span>
    </div>
  );
}

function Pill({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${className ?? ""}`}
    >
      {label}
    </span>
  );
}

// ─── Gap Detail Drawer ────────────────────────────────────────────────────────

function GapDetailDrawer({
  gap,
  org,
  brandId,
  onStatusChange,
}: {
  gap: GapRecord | null;
  org: string;
  brandId: string;
  onStatusChange: (gapId: string, status: string) => void;
}) {
  const [updating, setUpdating] = React.useState(false);

  async function patchStatus(status: string) {
    if (!gap) return;
    setUpdating(true);
    await fetch(`/api/organizations/${org}/brands/${brandId}/gaps`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gapId: gap.id, status }),
    });
    onStatusChange(gap.id, status);
    setUpdating(false);
  }

  if (!gap) return null;

  const score = Math.round(gap.opportunityScore);
  const scoreColor =
    score >= 70 ? "#C0392B" : score >= 40 ? "#B05E00" : "#1A7F5A";
  const gapTypeLabel = GAP_TYPE_LABEL[gap.gapType] ?? gap.gapType;
  const sourceLabel = gap.sourceType
    ? SOURCE_LABEL[gap.sourceType] ?? gap.sourceType
    : "—";

  const totalApps = gap.competitorCount + gap.brandCount;
  const competitorPct =
    totalApps > 0 ? Math.round((gap.competitorCount / totalApps) * 100) : 0;
  const brandPct = totalApps > 0 ? 100 - competitorPct : 0;

  return (
    <Dialog.Content
      className="fixed inset-y-0 right-0 w-[480px] bg-white border-l border-[#D8D3CD] flex flex-col z-50 shadow-2xl"
      style={{ fontFamily: "'IBM Plex Mono', monospace" }}
    >
      <Dialog.Close className="absolute top-4 right-4 text-[#6E7775] hover:text-[#1E2426] transition-colors">
        <span className="text-xs">ESC</span>
      </Dialog.Close>

      <div className="px-6 py-5 border-b border-[#D8D3CD]">
        <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-1">
          {gapTypeLabel}
        </p>
        <h2 className="text-sm font-semibold text-[#1E2426] break-all">
          {gap.domain}
        </h2>
        {gap.url && (
          <a
            href={gap.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-[#6E7775] hover:text-[#1E2426] flex items-center gap-1 mt-1 break-all"
          >
            <ExternalLink className="h-2.5 w-2.5 flex-shrink-0" />
            {gap.url.length > 60 ? gap.url.slice(0, 60) + "…" : gap.url}
          </a>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6">
        {/* Score + meta */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#F5F2EE] rounded p-3">
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-1">Gap-score</p>
            <p className="text-2xl font-semibold tabular-nums" style={{ color: scoreColor }}>
              {score}
            </p>
            <p className="text-[10px] text-[#6E7775]">av 100</p>
          </div>
          <div className="bg-[#F5F2EE] rounded p-3">
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-1">Kildetype</p>
            <p className="text-xs font-medium text-[#1E2426]">{sourceLabel}</p>
          </div>
          <div className="bg-[#F5F2EE] rounded p-3">
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-1">Prioritet</p>
            <Pill
              label={PRIORITY_LABEL[gap.priority] ?? gap.priority}
              className={PRIORITY_BADGE[gap.priority] ?? PRIORITY_BADGE.medium}
            />
          </div>
        </div>

        {/* Presence comparison */}
        <div>
          <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-3">Tilstedeværelse</p>
          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[10px] mb-1">
                <span className="text-[#C0392B] font-medium">Konkurrenter</span>
                <span className="tabular-nums text-[#6E7775]">{gap.competitorCount} ({competitorPct}%)</span>
              </div>
              <div className="h-2 bg-[#F5F2EE] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#C0392B] rounded-full"
                  style={{ width: `${competitorPct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] mb-1">
                <span className="text-[#1A7F5A] font-medium">Eget merke</span>
                <span className="tabular-nums text-[#6E7775]">{gap.brandCount} ({brandPct}%)</span>
              </div>
              <div className="h-2 bg-[#F5F2EE] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1A7F5A] rounded-full"
                  style={{ width: `${brandPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Competitors */}
        {gap.competitorsJson && gap.competitorsJson.length > 0 && (
          <div>
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-2">Konkurrenter tilstede</p>
            <div className="flex flex-wrap gap-1.5">
              {gap.competitorsJson.map((c) => (
                <span
                  key={c}
                  className="text-[10px] px-2 py-0.5 bg-[#F8D7DA] text-[#C0392B] rounded border border-[#F5C2C7]"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Affected prompts */}
        {gap.affectedPromptsJson && gap.affectedPromptsJson.length > 0 && (
          <div>
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-2">
              Berørte fraser ({gap.affectedPromptsJson.length})
            </p>
            <div className="space-y-1">
              {gap.affectedPromptsJson.map((p, i) => (
                <div
                  key={i}
                  className="text-[10px] text-[#1E2426] bg-[#F5F2EE] rounded px-2 py-1.5 leading-relaxed"
                >
                  {p}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Status actions */}
      <div className="px-6 py-4 border-t border-[#D8D3CD] bg-[#FAFAF9]">
        <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-2">Oppdater status</p>
        <div className="flex gap-2 flex-wrap">
          {[
            { status: "in_progress", label: "Under arbeid" },
            { status: "resolved", label: "Merkt løst" },
            { status: "ignored", label: "Ignorer" },
            { status: "open", label: "Gjenåpne" },
          ]
            .filter((a) => a.status !== gap.status)
            .map((action) => (
              <button
                key={action.status}
                onClick={() => patchStatus(action.status)}
                disabled={updating}
                className="text-[10px] px-3 py-1.5 border border-[#D8D3CD] rounded hover:bg-[#E8E4DF] text-[#1E2426] transition-colors disabled:opacity-50"
              >
                {action.label}
              </button>
            ))}
        </div>
        {gap.url && (
          <a
            href={gap.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center gap-1.5 text-[10px] text-[#6E7775] hover:text-[#1E2426] transition-colors"
          >
            <ExternalLink className="h-3 w-3" />
            Åpne kilde i ny fane
          </a>
        )}
      </div>
    </Dialog.Content>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function GapsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [gaps, setGaps] = React.useState<GapRecord[]>([]);
  const [byType, setByType] = React.useState<Record<string, number>>({});
  const [loading, setLoading] = React.useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = React.useState("open");
  const [activeTab, setActiveTab] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [sortKey, setSortKey] = React.useState<SortKey>("opportunityScore");

  // Drawer
  const [selectedGap, setSelectedGap] = React.useState<GapRecord | null>(null);

  async function load(status: string) {
    setLoading(true);
    const res = await fetch(
      `/api/organizations/${org}/brands/${brandId}/gaps?status=${status}`
    );
    const j = await res.json();
    setGaps(j.data ?? []);
    setByType(j.byType ?? {});
    setLoading(false);
  }

  React.useEffect(() => {
    load(statusFilter);
  }, [org, brandId, statusFilter]);

  function handleStatusChange(gapId: string, newStatus: string) {
    setGaps((prev) =>
      prev.map((g) => (g.id === gapId ? { ...g, status: newStatus } : g))
    );
    if (selectedGap?.id === gapId) {
      setSelectedGap((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
  }

  // Derived counts
  const criticalCount = gaps.filter((g) => g.priority === "critical").length;
  const highCount = gaps.filter((g) => g.priority === "high").length;
  const sourceGapCount = gaps.filter((g) => g.gapType === "source_gap").length;
  const aioGapCount = gaps.filter((g) => g.gapType === "aio_gap").length;

  // Filtering + sorting
  const filtered = React.useMemo(() => {
    let list = [...gaps];

    if (activeTab !== "all") {
      list = list.filter((g) => g.gapType === activeTab);
    }
    if (priorityFilter !== "all") {
      list = list.filter((g) => g.priority === priorityFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (g) =>
          g.domain.toLowerCase().includes(q) ||
          (g.url ?? "").toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortKey === "opportunityScore") return b.opportunityScore - a.opportunityScore;
      if (sortKey === "competitorCount") return b.competitorCount - a.competitorCount;
      if (sortKey === "affectedPromptsJson")
        return (b.affectedPromptsJson?.length ?? 0) - (a.affectedPromptsJson?.length ?? 0);
      return 0;
    });

    return list;
  }, [gaps, activeTab, priorityFilter, search, sortKey]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Laster gap-analyse…
      </div>
    );
  }

  return (
    <Dialog.Root
      open={!!selectedGap}
      onOpenChange={(open) => { if (!open) setSelectedGap(null); }}
    >
      <div
        className="flex flex-col gap-5 max-w-6xl"
        style={{ fontFamily: "'IBM Plex Mono', monospace" }}
      >
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold text-[#1E2426]">
                Muligheter og gap
              </h1>
              {gaps.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 bg-[#F5F2EE] border border-[#D8D3CD] text-[#6E7775] rounded">
                  {gaps.length} gap
                </span>
              )}
            </div>
            <p className="text-xs text-[#6E7775] mt-0.5">
              Kilder og URL-er der konkurrenter er til stede, men merkevaren din ikke
            </p>
          </div>

          {/* Status filter */}
          <div className="flex gap-1">
            {[
              { value: "open", label: "Åpne" },
              { value: "in_progress", label: "Under arbeid" },
              { value: "resolved", label: "Løst" },
              { value: "ignored", label: "Ignorert" },
              { value: "all", label: "Alle" },
            ].map((s) => (
              <button
                key={s.value}
                onClick={() => setStatusFilter(s.value)}
                className={`text-[10px] px-2.5 py-1 rounded border transition-colors ${
                  statusFilter === s.value
                    ? "bg-[#1E2426] text-white border-[#1E2426]"
                    : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426] hover:text-[#1E2426]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {gaps.length === 0 ? (
          <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
            <TrendingDown className="h-5 w-5 text-[#D8D3CD] mx-auto mb-3" />
            <p className="text-sm font-medium text-[#1E2426]">Ingen gap-data ennå</p>
            <p className="text-xs text-[#6E7775] mt-1">
              Kjør fraser for å generere gap-analyse fra AI-svarmønstre.
            </p>
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-4 gap-3">
              <div className="bg-white border border-[#D8D3CD] rounded p-3">
                <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Kritiske gap</p>
                <p className="text-2xl font-semibold text-[#C0392B] mt-1 tabular-nums">
                  {criticalCount}
                </p>
                <p className="text-[10px] text-[#6E7775] mt-0.5">høyest prioritet</p>
              </div>
              <div className="bg-white border border-[#D8D3CD] rounded p-3">
                <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Høye gap</p>
                <p className="text-2xl font-semibold text-[#B05E00] mt-1 tabular-nums">
                  {highCount}
                </p>
                <p className="text-[10px] text-[#6E7775] mt-0.5">trenger oppmerksomhet</p>
              </div>
              <div className="bg-white border border-[#D8D3CD] rounded p-3">
                <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Kilde-gap</p>
                <p className="text-2xl font-semibold text-[#1E2426] mt-1 tabular-nums">
                  {sourceGapCount}
                </p>
                <p className="text-[10px] text-[#6E7775] mt-0.5">domenemangel</p>
              </div>
              <div className="bg-white border border-[#D8D3CD] rounded p-3">
                <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">AIO-gap</p>
                <p className="text-2xl font-semibold text-[#1E2426] mt-1 tabular-nums">
                  {aioGapCount}
                </p>
                <p className="text-[10px] text-[#6E7775] mt-0.5">AI Overview-mangel</p>
              </div>
            </div>

            {/* Tabs */}
            <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
              <Tabs.List className="flex gap-0 border-b border-[#D8D3CD]">
                {TAB_FILTERS.map((tab) => {
                  const count =
                    tab.gapType !== undefined
                      ? (byType[tab.gapType] ?? 0)
                      : gaps.length;
                  return (
                    <Tabs.Trigger
                      key={tab.value}
                      value={tab.value}
                      className={`text-[10px] px-3 py-2 border-b-2 transition-colors whitespace-nowrap ${
                        activeTab === tab.value
                          ? "border-[#1E2426] text-[#1E2426] font-medium"
                          : "border-transparent text-[#6E7775] hover:text-[#1E2426]"
                      }`}
                    >
                      {tab.label}
                      {count > 0 && (
                        <span className="ml-1.5 text-[9px] text-[#6E7775]">
                          {count}
                        </span>
                      )}
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>

              <Tabs.Content value={activeTab} className="mt-4">
                {/* Filter bar */}
                <div className="flex items-center gap-3 mb-4 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[#6E7775]" />
                    <input
                      type="text"
                      placeholder="Søk på domene eller URL…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full pl-7 pr-3 py-1.5 text-xs border border-[#D8D3CD] rounded bg-white focus:outline-none focus:border-[#1E2426] text-[#1E2426] placeholder:text-[#6E7775]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Filter className="h-3 w-3 text-[#6E7775]" />
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="text-xs border border-[#D8D3CD] rounded px-2 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#6E7775]"
                    >
                      <option value="all">Alle prioriteter</option>
                      <option value="critical">Kritisk</option>
                      <option value="high">Høy</option>
                      <option value="medium">Middels</option>
                      <option value="low">Lav</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-[#6E7775]">Sorter:</span>
                    <select
                      value={sortKey}
                      onChange={(e) => setSortKey(e.target.value as SortKey)}
                      className="text-xs border border-[#D8D3CD] rounded px-2 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#6E7775]"
                    >
                      <option value="opportunityScore">Gap-score</option>
                      <option value="competitorCount">Konkurrenter</option>
                      <option value="affectedPromptsJson">Berørte fraser</option>
                    </select>
                  </div>
                </div>

                {/* Table */}
                <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                        <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[70px]">Type</th>
                        <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Domene / URL</th>
                        <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[90px]">Kildetype</th>
                        <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[110px]">Gap-score</th>
                        <th className="text-right px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[80px]">Konk.</th>
                        <th className="text-right px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[60px]">Brand</th>
                        <th className="text-right px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[80px]">Fraser</th>
                        <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[80px]">Prioritet</th>
                        <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[90px]">Status</th>
                        <th className="w-8" />
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((gap) => (
                        <tr
                          key={gap.id}
                          className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9] cursor-pointer"
                          style={{ height: "36px" }}
                          onClick={() => setSelectedGap(gap)}
                        >
                          <td className="px-3 py-2">
                            <Pill
                              label={
                                GAP_TYPE_LABEL[gap.gapType]
                                  ?.split("-")[0]
                                  .trim() ?? gap.gapType
                              }
                              className={`${GAP_TYPE_COLOR[gap.gapType] ?? "bg-[#F5F2EE] text-[#6E7775]"} border text-[9px]`}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-medium text-[#1E2426] truncate max-w-[200px]">
                              {gap.domain}
                            </p>
                            {gap.url && (
                              <p className="text-[10px] text-[#6E7775] truncate max-w-[200px]">
                                {gap.url}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {gap.sourceType && (
                              <span className="text-[10px] text-[#6E7775]">
                                {SOURCE_LABEL[gap.sourceType] ?? gap.sourceType}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <GapScoreBar score={gap.opportunityScore} />
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums font-semibold text-[#C0392B]">
                            {gap.competitorCount}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#1A7F5A] font-medium">
                            {gap.brandCount}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[#6E7775]">
                            {gap.affectedPromptsJson?.length ?? 0}
                          </td>
                          <td className="px-3 py-2">
                            <Pill
                              label={PRIORITY_LABEL[gap.priority] ?? gap.priority}
                              className={PRIORITY_BADGE[gap.priority] ?? PRIORITY_BADGE.medium}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <Pill
                              label={STATUS_LABEL[gap.status] ?? gap.status}
                              className={STATUS_BADGE[gap.status] ?? STATUS_BADGE.open}
                            />
                          </td>
                          <td className="px-3 py-2">
                            <ChevronRight className="h-3.5 w-3.5 text-[#6E7775]" />
                          </td>
                        </tr>
                      ))}
                      {filtered.length === 0 && (
                        <tr>
                          <td
                            colSpan={10}
                            className="px-4 py-8 text-center text-xs text-[#6E7775]"
                          >
                            Ingen gap samsvarer med de aktive filtrene.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Tabs.Content>
            </Tabs.Root>
          </>
        )}
      </div>

      {/* Drawer overlay */}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/20 z-40" />
        <GapDetailDrawer
          gap={selectedGap}
          org={org}
          brandId={brandId}
          onStatusChange={handleStatusChange}
        />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
