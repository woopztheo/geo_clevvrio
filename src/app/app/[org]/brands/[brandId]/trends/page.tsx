"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2, TrendingUp, TrendingDown, Minus } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { format } from "date-fns";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pct(v: number | null | undefined) {
  if (v == null) return "—";
  return `${Math.round((v as number) * 100)}%`;
}

function fmtDate(dateStr: string | Date) {
  try {
    return format(new Date(dateStr), "dd.MM");
  } catch {
    return String(dateStr).slice(0, 10);
  }
}

function fmtDateLong(dateStr: string | Date) {
  try {
    return format(new Date(dateStr), "dd.MM.yyyy");
  } catch {
    return String(dateStr).slice(0, 10);
  }
}

function mentionColor(v: number) {
  if (v >= 0.66) return "#1A7F5A";
  if (v >= 0.40) return "#B05E00";
  return "#C0392B";
}

// ─── Delta component ──────────────────────────────────────────────────────────

function Delta({ v, multiplier = 100 }: { v: number | null | undefined; multiplier?: number }) {
  if (v == null) return <span className="text-[#6E7775] text-xs">—</span>;
  const scaled = v * multiplier;
  const pp = Math.abs(scaled).toFixed(1);
  if (Math.abs(scaled) < 0.1) {
    return (
      <span className="flex items-center gap-0.5 text-[#6E7775] text-xs">
        <Minus className="h-3 w-3" />flat
      </span>
    );
  }
  if (v > 0) {
    return (
      <span className="flex items-center gap-0.5 text-[#1A7F5A] text-xs">
        <TrendingUp className="h-3 w-3" />+{pp}pp
      </span>
    );
  }
  return (
    <span className="flex items-center gap-0.5 text-[#C0392B] text-xs">
      <TrendingDown className="h-3 w-3" />-{pp}pp
    </span>
  );
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MODEL_NAMES: Record<string, string> = {
  openai: "GPT-4o",
  anthropic: "Claude Opus 4",
  gemini: "Gemini 2.5 Pro",
  meta: "Llama 3.3 70B",
  xai: "Grok 3",
};

const COUNTRY_NAMES: Record<string, string> = {
  no: "Norge (totalt)",
  "no-oslo": "Oslo",
  "no-bergen": "Bergen",
  "no-trondheim": "Trondheim",
  "no-stavanger": "Stavanger",
  us: "USA",
  gb: "Storbritannia",
  de: "Tyskland",
  fr: "Frankrike",
  se: "Sverige",
};

// Competitor colors — cycling palette of muted greys/blues
const COMPETITOR_COLORS = [
  "#8B9FA8", "#A89B8B", "#8B94A8", "#A88B8B", "#8BA8A0", "#A8A88B",
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface Snapshot {
  id: string;
  date: string | Date;
  mentionRate: number | null;
  recommendationRate: number | null;
  shareOfVoice: number | null;
  aiVisibilityScore: number | null;
}

interface TrendEvent {
  id: string;
  severity: string;
  title: string;
  description: string | null;
  date: string | Date;
  delta: number | null;
  prevValue: number | null;
  currValue: number | null;
  entityName: string | null;
  eventType: string;
}

interface CompetitorPoint { date: string | Date; mentionRate: number; sov: number }
interface CompetitorTrend { id: string; name: string; points: CompetitorPoint[] }

interface ModelSnap {
  providerKey: string;
  mentionRate: number;
  recommendationRate: number;
  avgRank: number | null;
  stabilityScore: number;
  samplesRun: number;
}

interface LocationSnap {
  countryCode: string;
  mentionRate: number;
  sov: number;
  recommendationRate: number;
  avgRank: number | null;
  samplesRun: number;
}

// ─── Custom tooltip ───────────────────────────────────────────────────────────

interface TooltipEntry { name: string; value: number; color: string; dataKey: string }

function ChartTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#D8D3CD] rounded shadow-sm p-3 text-[10px] max-w-[200px]">
      <p className="font-semibold text-[#1E2426] mb-1.5">{label}</p>
      {payload.map(p => (
        <div key={p.dataKey} className="flex items-center gap-2 leading-5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
          <span className="text-[#6E7775] truncate">{p.name}</span>
          <span className="font-medium text-[#1E2426] ml-auto pl-2 shrink-0">
            {typeof p.value === "number"
              ? p.dataKey === "aiVisibilityScore"
                ? Math.round(p.value)
                : `${Math.round(p.value * 100)}%`
              : p.value}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Severity border/icon helpers ─────────────────────────────────────────────

function severityBorder(s: string) {
  if (s === "high" || s === "critical") return "#C0392B";
  if (s === "medium" || s === "warning") return "#B05E00";
  return "#93C5FD"; // blue/info
}

function severityText(s: string) {
  if (s === "high" || s === "critical") return "#C0392B";
  if (s === "medium" || s === "warning") return "#B05E00";
  return "#1a4a7f";
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TrendsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [snapshots, setSnapshots] = React.useState<Snapshot[]>([]);
  const [events, setEvents] = React.useState<TrendEvent[]>([]);
  const [deltas, setDeltas] = React.useState<Record<string, number> | null>(null);
  const [competitorTrends, setCompetitorTrends] = React.useState<CompetitorTrend[]>([]);
  const [modelBreakdown, setModelBreakdown] = React.useState<ModelSnap[]>([]);
  const [locationBreakdown, setLocationBreakdown] = React.useState<LocationSnap[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [days, setDays] = React.useState(30);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/organizations/${org}/brands/${brandId}/trends?days=${days}`)
      .then(r => r.json())
      .then(j => {
        setSnapshots(j.snapshots ?? []);
        setEvents(j.events ?? []);
        setDeltas(j.deltas ?? null);
        setCompetitorTrends(j.competitorTrends ?? []);
        setModelBreakdown(j.modelBreakdown ?? []);
        setLocationBreakdown(j.locationBreakdown ?? []);
        setLoading(false);
      });
  }, [org, brandId, days]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Laster trender...
      </div>
    );
  }

  const latest = snapshots[snapshots.length - 1];

  // Brand visibility chart data
  const brandChartData = snapshots.map(s => ({
    date: fmtDate(s.date),
    aiVisibilityScore: s.aiVisibilityScore,
    mentionRate: s.mentionRate,
    shareOfVoice: s.shareOfVoice,
    recRate: s.recommendationRate,
  }));

  // Competitor chart data — merge all onto one timeline
  const activeCompetitors = competitorTrends.filter(c => c.points.length > 1);
  const allCompDates = [...new Set(
    activeCompetitors.flatMap(c => c.points.map(p => String(p.date).slice(0, 10)))
  )].sort();

  const brandByDate = new Map(
    snapshots.map(s => [String(s.date).slice(0, 10), s.mentionRate])
  );

  const compChartData = allCompDates.map(date => {
    const entry: Record<string, string | number | null> = { date: fmtDate(date) };
    entry["brand"] = brandByDate.get(date) ?? null;
    for (const comp of activeCompetitors) {
      const pt = comp.points.find(p => String(p.date).slice(0, 10) === date);
      entry[comp.id] = pt?.mentionRate ?? null;
    }
    return entry;
  });

  // Table: last 30 snapshots reversed (newest first)
  const tableRows = [...snapshots].reverse().slice(0, 30);

  const hasEmpty = snapshots.length === 0 && events.length === 0;

  return (
    <div className="flex flex-col gap-6 max-w-5xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">Trender og historikk</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            {snapshots.length} daglige snapshots · {events.length} endringshendelser
          </p>
        </div>
        <div className="flex border border-[#D8D3CD] rounded overflow-hidden text-[10px]">
          {[30, 90].map(d => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-2.5 py-1.5 transition-colors ${
                days === d ? "bg-[#1E2426] text-white" : "text-[#6E7775] hover:bg-[#E8E4DF]"
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Period delta cards */}
      {deltas && (
        <div className="grid grid-cols-4 gap-3">
          {[
            {
              label: "AI Visibility Score",
              key: "aiVisibilityScore",
              current: latest?.aiVisibilityScore,
              isScore: true,
            },
            {
              label: "Mention Rate",
              key: "mentionRate",
              current: latest?.mentionRate,
              isScore: false,
            },
            {
              label: "Share of Voice",
              key: "shareOfVoice",
              current: latest?.shareOfVoice,
              isScore: false,
            },
            {
              label: "Rec Rate",
              key: "recommendationRate",
              current: latest?.recommendationRate,
              isScore: false,
            },
          ].map(({ label, key, current, isScore }) => (
            <div key={key} className="bg-white border border-[#D8D3CD] rounded p-4">
              <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">{label}</p>
              <p className="text-2xl font-semibold text-[#1E2426] mt-1.5 tabular-nums leading-none">
                {current != null
                  ? isScore
                    ? Math.round(current)
                    : pct(current)
                  : "—"}
              </p>
              <div className="mt-1">
                <Delta v={deltas[key]} multiplier={isScore ? 1 : 100} />
              </div>
              <p className="text-[10px] text-[#6E7775] mt-0.5">vs forrige periode</p>
            </div>
          ))}
        </div>
      )}

      {/* 1. Brand visibility time series — chart */}
      {snapshots.length > 1 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD] flex items-center justify-between">
            <p className="text-xs font-semibold text-[#1E2426]">Brand synlighet over tid</p>
            <p className="text-[10px] text-[#6E7775]">{snapshots.length} snapshots</p>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={brandChartData} margin={{ top: 4, right: 16, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5F2EE" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "#6E7775", fontFamily: "IBM Plex Mono" }}
                  tickLine={false}
                  axisLine={{ stroke: "#D8D3CD" }}
                />
                <YAxis
                  yAxisId="pct"
                  orientation="left"
                  tickFormatter={v => `${Math.round(v * 100)}%`}
                  tick={{ fontSize: 10, fill: "#6E7775", fontFamily: "IBM Plex Mono" }}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, 1]}
                />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 10, fontFamily: "IBM Plex Mono", paddingTop: 8 }} />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="mentionRate"
                  name="Mention Rate"
                  stroke="#1A7F5A"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls
                />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="shareOfVoice"
                  name="Share of Voice"
                  stroke="#B05E00"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                  dot={false}
                  connectNulls
                />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="recRate"
                  name="Rec Rate"
                  stroke="#1a4a7f"
                  strokeWidth={1.5}
                  strokeDasharray="2 3"
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 2. Brand vs Competitors chart */}
      {activeCompetitors.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD]">
            <p className="text-xs font-semibold text-[#1E2426]">Brand vs konkurrenter — mention rate</p>
            <p className="text-[10px] text-[#6E7775] mt-0.5">
              {activeCompetitors.length} aktive konkurrenter
            </p>
          </div>
          <div className="p-4">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={compChartData} margin={{ top: 4, right: 16, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5F2EE" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "#6E7775", fontFamily: "IBM Plex Mono" }}
                  tickLine={false}
                  axisLine={{ stroke: "#D8D3CD" }}
                />
                <YAxis
                  tickFormatter={v => `${Math.round(v * 100)}%`}
                  tick={{ fontSize: 10, fill: "#6E7775", fontFamily: "IBM Plex Mono" }}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, 1]}
                />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 10, fontFamily: "IBM Plex Mono", paddingTop: 8 }} />
                {/* Brand — thick green solid */}
                <Line
                  type="monotone"
                  dataKey="brand"
                  name="Brand"
                  stroke="#1A7F5A"
                  strokeWidth={2.5}
                  dot={false}
                  connectNulls
                />
                {/* Competitors — thin grey dashed */}
                {activeCompetitors.map((comp, idx) => (
                  <Line
                    key={comp.id}
                    type="monotone"
                    dataKey={comp.id}
                    name={comp.name}
                    stroke={COMPETITOR_COLORS[idx % COMPETITOR_COLORS.length]}
                    strokeWidth={1.5}
                    strokeDasharray="3 2"
                    dot={false}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 3. Brand time series table */}
      {snapshots.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD]">
            <p className="text-xs font-semibold text-[#1E2426]">Historikk — daglige snapshots</p>
            <p className="text-[10px] text-[#6E7775] mt-0.5">Siste {Math.min(tableRows.length, 30)} dager, nyeste forst</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                  {["Dato", "AI Score", "Mention Rate", "SOV", "Rec Rate", "Δ Score", "Δ Mention"].map(h => (
                    <th key={h} className="text-left px-4 py-2 text-[10px] font-medium text-[#6E7775]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((s, i) => {
                  const prev = tableRows[i + 1]; // older snapshot
                  const dScore =
                    prev && s.aiVisibilityScore != null && prev.aiVisibilityScore != null
                      ? s.aiVisibilityScore - prev.aiVisibilityScore
                      : null;
                  const dMention =
                    prev && s.mentionRate != null && prev.mentionRate != null
                      ? s.mentionRate - prev.mentionRate
                      : null;
                  const isLatest = i === 0;
                  return (
                    <tr
                      key={s.id}
                      className={`border-b border-[#F5F2EE] last:border-0 ${
                        isLatest ? "bg-[#F5F2EE]" : "hover:bg-[#FAFAF9]"
                      }`}
                    >
                      <td className="px-4 py-2.5 tabular-nums text-[#6E7775]">
                        <div className="flex items-center gap-1.5">
                          {fmtDateLong(s.date)}
                          {isLatest && (
                            <span className="text-[9px] px-1.5 py-0.5 bg-[#1E2426] text-white rounded-full font-medium">
                              current
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-semibold tabular-nums text-[#1E2426]">
                        {s.aiVisibilityScore != null ? Math.round(s.aiVisibilityScore) : "—"}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums font-medium" style={{ color: s.mentionRate != null ? mentionColor(s.mentionRate) : "#6E7775" }}>
                        {pct(s.mentionRate)}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-[#1E2426]">{pct(s.shareOfVoice)}</td>
                      <td className="px-4 py-2.5 tabular-nums text-[#1E2426]">{pct(s.recommendationRate)}</td>
                      <td className="px-4 py-2.5">
                        {dScore != null ? (
                          <span style={{ color: dScore > 0.5 ? "#1A7F5A" : dScore < -0.5 ? "#C0392B" : "#6E7775" }}>
                            {dScore > 0 ? "+" : ""}{dScore.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-[#6E7775]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {dMention != null ? (
                          <span style={{ color: dMention > 0.005 ? "#1A7F5A" : dMention < -0.005 ? "#C0392B" : "#6E7775" }}>
                            {dMention > 0 ? "+" : ""}{(dMention * 100).toFixed(1)}pp
                          </span>
                        ) : (
                          <span className="text-[#6E7775]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Model breakdown */}
      {modelBreakdown.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD]">
            <p className="text-xs font-semibold text-[#1E2426]">Ytelse per modell</p>
            <p className="text-[10px] text-[#6E7775] mt-0.5">Siste snapshot per modell</p>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                {["Modell", "Mention Rate", "Rec Rate", "Avg Rang"].map(h => (
                  <th key={h} className="text-left px-4 py-2 text-[10px] font-medium text-[#6E7775]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...modelBreakdown]
                .sort((a, b) => b.mentionRate - a.mentionRate)
                .map(m => (
                  <tr key={m.providerKey} className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]">
                    <td className="px-4 py-2.5 font-medium text-[#1E2426]">
                      {MODEL_NAMES[m.providerKey] ?? m.providerKey}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1 bg-[#F5F2EE] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, m.mentionRate * 100)}%`,
                              backgroundColor: mentionColor(m.mentionRate),
                            }}
                          />
                        </div>
                        <span
                          className="tabular-nums font-medium text-xs"
                          style={{ color: mentionColor(m.mentionRate) }}
                        >
                          {pct(m.mentionRate)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{pct(m.recommendationRate)}</td>
                    <td className="px-4 py-2.5 tabular-nums text-[#6E7775]">
                      {m.avgRank != null ? `#${m.avgRank.toFixed(1)}` : "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. Location breakdown */}
      {locationBreakdown.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD]">
            <p className="text-xs font-semibold text-[#1E2426]">Ytelse per lokasjon</p>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                {["Marked", "Mention Rate", "SOV"].map(h => (
                  <th key={h} className="text-left px-4 py-2 text-[10px] font-medium text-[#6E7775]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...locationBreakdown]
                .sort((a, b) => b.mentionRate - a.mentionRate)
                .map(l => (
                  <tr key={l.countryCode} className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]">
                    <td className="px-4 py-2.5 font-medium text-[#1E2426]">
                      {COUNTRY_NAMES[l.countryCode] ?? l.countryCode.toUpperCase()}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1 bg-[#F5F2EE] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, l.mentionRate * 100)}%`,
                              backgroundColor: mentionColor(l.mentionRate),
                            }}
                          />
                        </div>
                        <span className="tabular-nums font-medium" style={{ color: mentionColor(l.mentionRate) }}>
                          {pct(l.mentionRate)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#1E2426]">{pct(l.sov)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. Change event timeline */}
      {events.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD]">
            <p className="text-xs font-semibold text-[#1E2426]">Endringshendelser</p>
            <p className="text-[10px] text-[#6E7775] mt-0.5">
              {events.length} hendelser oppdaget siste {days} dager
            </p>
          </div>
          <div className="divide-y divide-[#F5F2EE]">
            {events.map(ev => (
              <div
                key={ev.id}
                className="px-4 py-3 flex items-start gap-3 border-l-2"
                style={{ borderLeftColor: severityBorder(ev.severity) }}
              >
                <div className="flex flex-col items-center shrink-0 mt-0.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: severityBorder(ev.severity) }}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-[#1E2426]">{ev.title}</p>
                    <p className="text-[10px] text-[#6E7775] shrink-0 tabular-nums">
                      {fmtDateLong(ev.date)}
                    </p>
                  </div>
                  {ev.entityName && (
                    <p
                      className="text-[10px] font-medium mt-0.5"
                      style={{ color: severityText(ev.severity) }}
                    >
                      {ev.entityName}
                    </p>
                  )}
                  {ev.description && (
                    <p className="text-[10px] text-[#6E7775] mt-0.5 leading-relaxed">
                      {ev.description}
                    </p>
                  )}
                  {ev.prevValue != null && ev.currValue != null && (
                    <p className="text-[10px] text-[#6E7775] mt-1 tabular-nums">
                      {(ev.prevValue * 100).toFixed(1)}%
                      <span className="mx-1 text-[#D8D3CD]">→</span>
                      <span style={{ color: ev.currValue > ev.prevValue ? "#1A7F5A" : "#C0392B" }}>
                        {(ev.currValue * 100).toFixed(1)}%
                      </span>
                    </p>
                  )}
                  {ev.delta != null && ev.prevValue == null && (
                    <div className="mt-1">
                      <Delta v={ev.delta} />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {hasEmpty && (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <p className="text-sm font-medium text-[#1E2426]">Ingen trenddata enda</p>
          <p className="text-xs text-[#6E7775] mt-1">
            Kjor sporsmal for a begynne a bygge opp historiske trender.
          </p>
        </div>
      )}
    </div>
  );
}
