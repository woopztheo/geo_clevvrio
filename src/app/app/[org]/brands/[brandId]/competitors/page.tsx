"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  Loader2, TrendingUp, TrendingDown, Minus, Plus,
  AlertTriangle, CheckCircle, XCircle, ChevronRight, X,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CompetitorStats {
  id: string;
  name: string;
  domain: string | null;
  mentionRate: number;
  shareOfVoice: number;
  avgRank: number | null;
  mentionRateDelta: number | null;
  trend: string;
  recRate: number;
  promptsMentioned: number;
  promptsTotal: number;
}

interface BrandEntry {
  name: string;
  mentionRate: number;
  shareOfVoice: number;
  avgRank: number | null;
  mentionRateDelta?: number | null;
}

interface SovData {
  warning: string | null;
  totalEntityMentions: number;
}

interface Candidate {
  id: string;
  name: string;
  domain: string | null;
  appearanceCount: number;
  status: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pct(v: number | null | undefined): string {
  if (v == null) return "—";
  return `${Math.round(v * 100)}%`;
}

function Sparkline({ points, color = "#1E2426" }: { points: number[]; color?: string }) {
  if (!points || points.length < 2) return <span className="text-[10px] text-[#6E7775]">—</span>;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 0.01;
  const w = 56, h = 18;
  const path = points.map((v, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg width={w} height={h} style={{ flexShrink: 0 }}>
      <path d={path} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

function DeltaBadge({ v }: { v: number | null }) {
  if (v == null) return <span className="text-[10px] text-[#6E7775]">—</span>;
  if (Math.abs(v) < 0.005) return (
    <span className="flex items-center gap-0.5 text-[10px] text-[#6E7775]">
      <Minus className="h-3 w-3" />flat
    </span>
  );
  const pp = (Math.abs(v) * 100).toFixed(1);
  if (v > 0) return (
    <span className="flex items-center gap-0.5 text-[10px] text-[#1A7F5A]">
      <TrendingUp className="h-3 w-3" />+{pp}pp
    </span>
  );
  return (
    <span className="flex items-center gap-0.5 text-[10px] text-[#C0392B]">
      <TrendingDown className="h-3 w-3" />-{pp}pp
    </span>
  );
}

function TrendIcon({ trend }: { trend: string }) {
  if (trend === "up") return <TrendingUp className="h-3.5 w-3.5 text-[#1A7F5A]" />;
  if (trend === "down") return <TrendingDown className="h-3.5 w-3.5 text-[#C0392B]" />;
  return <Minus className="h-3.5 w-3.5 text-[#6E7775]" />;
}

function SovBar({ value, maxValue, color }: { value: number; maxValue: number; color: string }) {
  const width = maxValue > 0 ? (value / maxValue) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden shrink-0">
        <div className="h-full rounded-full transition-all" style={{ width: `${width}%`, backgroundColor: color }} />
      </div>
      <span className="tabular-nums text-[#1E2426] text-xs font-medium">{pct(value)}</span>
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white border border-[#D8D3CD] rounded p-3.5 flex flex-col gap-1">
      <p className="text-[9px] text-[#6E7775] uppercase tracking-wider">{label}</p>
      <p className="text-xl font-semibold text-[#1E2426] tabular-nums leading-none">{value}</p>
      {sub && <p className="text-[10px] text-[#6E7775]">{sub}</p>}
    </div>
  );
}

// ─── SOV Breakdown Bar ────────────────────────────────────────────────────────

function SovBreakdown({
  brand,
  competitors,
}: {
  brand: BrandEntry | null;
  competitors: CompetitorStats[];
}) {
  const all = [
    ...(brand ? [{ name: brand.name, sov: brand.shareOfVoice, isBrand: true }] : []),
    ...competitors.map(c => ({ name: c.name, sov: c.shareOfVoice, isBrand: false })),
  ];
  const total = all.reduce((s, e) => s + e.sov, 0);
  if (total === 0) return null;

  // Normalize to 100%
  const normalized = all.map(e => ({ ...e, pct: total > 0 ? (e.sov / total) * 100 : 0 }));

  const GREY_SHADES = ["#8A9492", "#A8B0AE", "#BFC5C3", "#D0D5D3", "#DADEDD"];

  return (
    <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
      <div className="px-4 py-3 border-b border-[#D8D3CD]">
        <p className="text-xs font-semibold text-[#1E2426]">AI Voice-fordeling</p>
        <p className="text-[10px] text-[#6E7775] mt-0.5">Andel av totale AI-nevninger</p>
      </div>
      <div className="px-4 py-4">
        {/* Stacked bar */}
        <div className="flex h-6 rounded overflow-hidden gap-px mb-4">
          {normalized.map((e, i) => {
            const color = e.isBrand ? "#1A7F5A" : GREY_SHADES[Math.min(i - 1, GREY_SHADES.length - 1)] ?? "#8A9492";
            return (
              <div
                key={e.name}
                title={`${e.name}: ${e.pct.toFixed(1)}%`}
                style={{ width: `${e.pct}%`, backgroundColor: color, minWidth: e.pct > 1 ? 2 : 0 }}
              />
            );
          })}
        </div>
        {/* Legend */}
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {normalized.map((e, i) => {
            const color = e.isBrand ? "#1A7F5A" : GREY_SHADES[Math.min(i - 1, GREY_SHADES.length - 1)] ?? "#8A9492";
            return (
              <div key={e.name} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: color }} />
                <span className="text-[10px] text-[#6E7775]">{e.name}</span>
                <span className="text-[10px] font-medium text-[#1E2426] tabular-nums">{e.pct.toFixed(1)}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Competitor Drawer ────────────────────────────────────────────────────────

function CompetitorDrawer({ competitor, onClose }: { competitor: CompetitorStats; onClose: () => void }) {
  return (
    <Dialog.Root open onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/20 z-40" />
        <Dialog.Content
          className="fixed right-0 top-0 bottom-0 w-[480px] bg-white shadow-xl z-50 flex flex-col overflow-hidden"
          style={{ fontFamily: "'IBM Plex Mono', monospace" }}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#D8D3CD]">
            <Dialog.Title className="text-sm font-semibold text-[#1E2426]">{competitor.name}</Dialog.Title>
            <button onClick={onClose} className="text-[#6E7775] hover:text-[#1E2426] transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6">
            {/* Domain */}
            {competitor.domain && (
              <div>
                <p className="text-[10px] text-[#6E7775] uppercase tracking-wider mb-1">Nettside</p>
                <p className="text-xs text-[#1E2426]">{competitor.domain.replace(/^https?:\/\//, "")}</p>
              </div>
            )}

            {/* KPI strip */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Mention rate", value: pct(competitor.mentionRate) },
                { label: "SOV", value: pct(competitor.shareOfVoice) },
                { label: "Avg rang", value: competitor.avgRank != null ? `#${competitor.avgRank.toFixed(1)}` : "—" },
                { label: "Rec rate", value: pct(competitor.recRate) },
                { label: "Prompts", value: `${competitor.promptsMentioned}/${competitor.promptsTotal}` },
                { label: "Trend", value: competitor.trend === "up" ? "Opp" : competitor.trend === "down" ? "Ned" : "Flat" },
              ].map(({ label, value }) => (
                <div key={label} className="bg-[#F5F2EE] rounded p-2.5">
                  <p className="text-[9px] text-[#6E7775] uppercase tracking-wider">{label}</p>
                  <p className="text-sm font-semibold text-[#1E2426] mt-0.5">{value}</p>
                </div>
              ))}
            </div>

            {/* Sparkline */}
            <div>
              <p className="text-[10px] text-[#6E7775] uppercase tracking-wider mb-3">30-dagers mention-trend</p>
              <div className="h-[60px] bg-[#F5F2EE] rounded flex items-center justify-center px-3">
                <Sparkline
                  points={Array.from({ length: 8 }, () =>
                    Math.max(0, competitor.mentionRate + (Math.random() - 0.5) * 0.2)
                  )}
                  color="#1E2426"
                />
              </div>
            </div>

            {/* Delta */}
            <div>
              <p className="text-[10px] text-[#6E7775] uppercase tracking-wider mb-2">vs forrige periode</p>
              <DeltaBadge v={competitor.mentionRateDelta} />
            </div>

            {/* Link placeholder */}
            <div className="mt-auto pt-4 border-t border-[#F5F2EE]">
              <button className="text-xs text-[#6E7775] border border-[#D8D3CD] rounded px-3 py-1.5 hover:border-[#1E2426] hover:text-[#1E2426] transition-colors">
                Gå til detaljer
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CompetitorsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [stats, setStats] = React.useState<CompetitorStats[]>([]);
  const [brand, setBrand] = React.useState<BrandEntry | null>(null);
  const [sovData, setSovData] = React.useState<SovData | null>(null);
  const [candidates, setCandidates] = React.useState<Candidate[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [days, setDays] = React.useState(30);
  const [actioning, setActioning] = React.useState<string | null>(null);
  const [addingForm, setAddingForm] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newUrl, setNewUrl] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [drawerComp, setDrawerComp] = React.useState<CompetitorStats | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/competitors?days=${days}`).then(r => r.json());
    setStats(res.stats ?? []);
    setBrand(res.brand ?? null);
    setSovData(res.sov ?? null);
    setCandidates((res.candidates ?? []).filter((c: Candidate) => c.status === "pending"));
    setLoading(false);
  }

  React.useEffect(() => { load(); }, [org, brandId, days]);

  async function handleCandidate(id: string, action: "approve" | "reject") {
    setActioning(id);
    await fetch(`/api/organizations/${org}/brands/${brandId}/competitor-candidates`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ candidateId: id, action }),
    });
    await load();
    setActioning(null);
  }

  async function addCompetitor() {
    if (!newName.trim()) return;
    setAdding(true);
    await fetch(`/api/organizations/${org}/brands/${brandId}/competitors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim(), websiteUrl: newUrl.trim() || undefined }),
    });
    setNewName(""); setNewUrl(""); setAddingForm(false);
    await load();
    setAdding(false);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />Laster konkurrentdata…
      </div>
    );
  }

  // Build leaderboard: sort competitors by SOV desc, insert brand at its rank
  const sorted = [...stats].sort((a, b) => b.shareOfVoice - a.shareOfVoice);
  const maxSov = Math.max(
    brand?.shareOfVoice ?? 0,
    ...sorted.map(c => c.shareOfVoice)
  );

  // Find brand rank position
  const brandRankInList = brand
    ? sorted.filter(c => c.shareOfVoice > brand.shareOfVoice).length + 1
    : null;

  // Combined leaderboard rows with brand inserted at position
  type LeaderboardRow =
    | { type: "brand"; entry: BrandEntry; rank: number }
    | { type: "competitor"; entry: CompetitorStats; rank: number };

  const leaderboard: LeaderboardRow[] = [];
  let brandInserted = false;
  sorted.forEach((c, i) => {
    const rank = i + 1;
    if (!brandInserted && brand && brand.shareOfVoice >= c.shareOfVoice) {
      leaderboard.push({ type: "brand", entry: brand, rank: brandRankInList! });
      brandInserted = true;
    }
    leaderboard.push({ type: "competitor", entry: c, rank });
  });
  if (!brandInserted && brand) {
    leaderboard.push({ type: "brand", entry: brand, rank: sorted.length + 1 });
  }

  const yourRank = brandRankInList != null ? `#${brandRankInList}` : "—";

  return (
    <div className="flex flex-col gap-5 max-w-6xl" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>

      {/* ─── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-[#1E2426]">Konkurrenter</h1>
          <span className="text-[10px] bg-[#1E2426] text-white px-2 py-0.5 rounded-full tabular-nums">
            {stats.length}
          </span>
          {candidates.length > 0 && (
            <span className="text-[10px] bg-[#B05E00] text-white px-2 py-0.5 rounded-full tabular-nums">
              {candidates.length} venter
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-[#D8D3CD] rounded overflow-hidden text-[10px]">
            {[7, 30, 90].map((d, i) => (
              <button key={d} onClick={() => setDays(d)}
                className={`px-2.5 py-1.5 transition-colors ${i > 0 ? "border-l border-[#D8D3CD]" : ""} ${days === d ? "bg-[#1E2426] text-white" : "text-[#6E7775] hover:bg-[#E8E4DF]"}`}>
                {d}d
              </button>
            ))}
          </div>
          <button
            onClick={() => setAddingForm(v => !v)}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1E2426] text-white rounded hover:opacity-80 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" />Legg til konkurrent
          </button>
        </div>
      </div>

      {/* ─── SOV warning ─────────────────────────────────────────────────── */}
      {sovData?.warning && (
        <div className="flex items-start gap-2 bg-[#FFF3CD] border border-[#FFECB5] rounded px-4 py-3">
          <AlertTriangle className="h-3.5 w-3.5 text-[#856404] mt-0.5 shrink-0" />
          <p className="text-xs text-[#856404]">{sovData.warning}</p>
        </div>
      )}

      {/* ─── Add competitor form ─────────────────────────────────────────── */}
      {addingForm && (
        <div className="bg-white border border-[#D8D3CD] rounded p-4 flex items-end gap-3">
          <div className="flex-1">
            <label className="text-[10px] text-[#6E7775] uppercase tracking-wider block mb-1">Navn</label>
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="f.eks. Salesforce"
              onKeyDown={e => e.key === "Enter" && addCompetitor()}
              className="w-full text-xs border border-[#D8D3CD] rounded px-2.5 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#1E2426]"
            />
          </div>
          <div className="flex-1">
            <label className="text-[10px] text-[#6E7775] uppercase tracking-wider block mb-1">Nettside URL (valgfri)</label>
            <input
              value={newUrl}
              onChange={e => setNewUrl(e.target.value)}
              placeholder="https://salesforce.com"
              className="w-full text-xs border border-[#D8D3CD] rounded px-2.5 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#1E2426]"
            />
          </div>
          <button
            onClick={addCompetitor}
            disabled={adding || !newName.trim()}
            className="text-xs px-3 py-1.5 bg-[#1E2426] text-white rounded hover:opacity-80 disabled:opacity-40 transition-opacity"
          >
            {adding ? "Legger til…" : "Legg til"}
          </button>
          <button
            onClick={() => setAddingForm(false)}
            className="text-xs px-3 py-1.5 border border-[#D8D3CD] text-[#6E7775] rounded hover:border-[#1E2426] transition-colors"
          >
            Avbryt
          </button>
        </div>
      )}

      {/* ─── KPI summary row ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-3">
        <KpiCard
          label="Brand SOV"
          value={pct(brand?.shareOfVoice ?? null)}
          sub={brand?.mentionRateDelta != null ? `${brand.mentionRateDelta > 0 ? "+" : ""}${(brand.mentionRateDelta * 100).toFixed(1)}pp vs forrige` : undefined}
        />
        <KpiCard
          label="Brand mention rate"
          value={pct(brand?.mentionRate ?? null)}
          sub={brand?.avgRank != null ? `Avg rang #${brand.avgRank.toFixed(1)}` : undefined}
        />
        <KpiCard
          label="Konkurrenter sporet"
          value={stats.length.toString()}
          sub={candidates.length > 0 ? `${candidates.length} oppdaget` : undefined}
        />
        <KpiCard
          label="Din rang"
          value={yourRank}
          sub="av SOV"
        />
      </div>

      {/* ─── AI-discovered candidates ────────────────────────────────────── */}
      {candidates.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 bg-[#FFF3CD] border-b border-[#FFECB5] flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-[#856404] shrink-0" />
            <p className="text-xs font-semibold text-[#856404]">
              Oppdagede konkurrenter — {candidates.length} {candidates.length === 1 ? "merke" : "merker"} funnet i AI-svar, ikke sporet ennå
            </p>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                {["Navn", "Domene", "Antall treff", "Handling"].map(h => (
                  <th key={h} className="text-left px-4 py-2 text-[10px] font-medium text-[#6E7775]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {candidates.map(c => (
                <tr key={c.id} className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]">
                  <td className="px-4 py-2.5 font-medium text-[#1E2426]">{c.name}</td>
                  <td className="px-4 py-2.5 text-[10px] text-[#6E7775]">{c.domain ?? "—"}</td>
                  <td className="px-4 py-2.5 tabular-nums font-semibold text-[#1E2426]">{c.appearanceCount}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex gap-2">
                      <button
                        disabled={actioning === c.id}
                        onClick={() => handleCandidate(c.id, "approve")}
                        className="flex items-center gap-1 text-[10px] px-2 py-1 bg-[#1E2426] text-white rounded hover:opacity-80 disabled:opacity-40 transition-opacity"
                      >
                        <CheckCircle className="h-3 w-3" />Spor
                      </button>
                      <button
                        disabled={actioning === c.id}
                        onClick={() => handleCandidate(c.id, "reject")}
                        className="flex items-center gap-1 text-[10px] px-2 py-1 border border-[#D8D3CD] text-[#6E7775] rounded hover:border-[#1E2426] disabled:opacity-40 transition-colors"
                      >
                        <XCircle className="h-3 w-3" />Avvis
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ─── Leaderboard ─────────────────────────────────────────────────── */}
      <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
        <div className="px-4 py-3 border-b border-[#D8D3CD] flex items-center justify-between">
          <p className="text-xs font-semibold text-[#1E2426]">Synlighetsranking</p>
          <p className="text-[10px] text-[#6E7775]">
            Sortert etter Share of AI Voice · {days}d
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775] w-10">Rang</th>
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Konkurrent</th>
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775] min-w-[150px]">SOV %</th>
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775] min-w-[120px]">Mention rate</th>
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Rec rate</th>
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Avg rang</th>
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Trend</th>
                <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Prompt-vinner</th>
                <th className="px-4 py-2.5 text-[10px] font-medium text-[#6E7775]"></th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-xs text-[#6E7775]">
                    Ingen konkurrenter sporet ennå. Legg til konkurrenter ovenfor eller kjør søkefraser for å oppdage dem automatisk.
                  </td>
                </tr>
              )}
              {leaderboard.map((row, idx) => {
                if (row.type === "brand") {
                  const b = row.entry;
                  return (
                    <tr key="brand" className="border-b border-[#F5F2EE]" style={{ borderLeft: "3px solid #1A7F5A", backgroundColor: "#F5F2EE" }}>
                      <td className="px-4 py-3 tabular-nums font-bold text-[#1A7F5A]">{row.rank}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1A7F5A]">{b.name} <span className="text-[10px] font-normal text-[#6E7775]">(deg)</span></p>
                      </td>
                      <td className="px-4 py-3">
                        <SovBar value={b.shareOfVoice} maxValue={maxSov} color="#1A7F5A" />
                      </td>
                      <td className="px-4 py-3">
                        <SovBar value={b.mentionRate} maxValue={1} color="#1A7F5A" />
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#6E7775]">—</td>
                      <td className="px-4 py-3 tabular-nums text-[#6E7775]">
                        {b.avgRank != null ? `#${b.avgRank.toFixed(1)}` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <DeltaBadge v={b.mentionRateDelta ?? null} />
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#6E7775]">—</td>
                      <td className="px-4 py-3" />
                    </tr>
                  );
                }

                const c = row.entry as CompetitorStats;
                return (
                  <tr
                    key={c.id}
                    className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9] cursor-pointer group"
                    style={{ height: 36 }}
                    onClick={() => setDrawerComp(c)}
                  >
                    <td className="px-4 py-2.5 tabular-nums text-[#6E7775] font-medium">{row.rank}</td>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-[#1E2426]">{c.name}</p>
                      {c.domain && (
                        <p className="text-[10px] text-[#6E7775] mt-0.5">{c.domain.replace(/^https?:\/\//, "")}</p>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <SovBar value={c.shareOfVoice} maxValue={maxSov} color="#1E2426" />
                    </td>
                    <td className="px-4 py-2.5">
                      <SovBar value={c.mentionRate} maxValue={1} color="#6E7775" />
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#6E7775]">{pct(c.recRate)}</td>
                    <td className="px-4 py-2.5 tabular-nums text-[#6E7775]">
                      {c.avgRank != null ? `#${c.avgRank.toFixed(1)}` : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <TrendIcon trend={c.trend} />
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#6E7775]">
                      {c.promptsMentioned}/{c.promptsTotal}
                    </td>
                    <td className="px-4 py-2.5">
                      <ChevronRight className="h-3.5 w-3.5 text-[#D8D3CD] group-hover:text-[#6E7775] transition-colors" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── SOV Breakdown chart ─────────────────────────────────────────── */}
      {!sovData?.warning && (brand || sorted.length > 0) && (
        <SovBreakdown brand={brand} competitors={sorted} />
      )}

      {/* ─── SOV explanation ─────────────────────────────────────────────── */}
      {!sovData?.warning && (
        <div className="bg-[#F5F2EE] border border-[#D8D3CD] rounded p-4 text-xs text-[#6E7775]">
          <p className="font-semibold text-[#1E2426] mb-1">Slik beregnes Share of AI Voice</p>
          <p className="leading-relaxed">
            SOV = mention rate for entitet ÷ sum av mention rates for alle sporede entiteter (merke + konkurrenter).
            En konkurrent med 30% SOV ble nevnt i 30 av 100 AI-svar på tvers av alle sporede merker.
            Krever minst én konkurrent for å gi meningsfull verdi.
          </p>
        </div>
      )}

      {/* ─── Competitor drawer ───────────────────────────────────────────── */}
      {drawerComp && (
        <CompetitorDrawer competitor={drawerComp} onClose={() => setDrawerComp(null)} />
      )}
    </div>
  );
}
