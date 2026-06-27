"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid,
} from "recharts";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pct(v: number | null | undefined) {
  if (v == null) return "—";
  return `${Math.round(v * 100)}%`;
}

function mentionColor(v: number) {
  if (v >= 0.60) return "#1A7F5A";
  if (v >= 0.40) return "#B05E00";
  return "#C0392B";
}

// ─── Country name resolution (Norwegian-market aware) ─────────────────────────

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
  dk: "Danmark",
  nl: "Nederland",
  fi: "Finland",
  au: "Australia",
  ca: "Canada",
  sg: "Singapore",
};

function countryName(code: string) {
  return COUNTRY_NAMES[code] ?? code.toUpperCase();
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface LocationRow {
  countryCode: string;
  mentionRate: number;
  recommendationRate: number;
  avgRank: number | null;
  shareOfVoice: number;
  samplesRun: number;
  aioPresenceRate: number | null;
  aioMentionRate: number | null;
  aioScans: number;
}

interface AioCountryStat { scans: number; aioRate: number; brandAioRate: number }

// ─── Sub-components ───────────────────────────────────────────────────────────

function MentionBar({ val }: { val: number }) {
  const color = mentionColor(val);
  return (
    <div className="flex items-center gap-2">
      <div className="w-20 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden shrink-0">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, val * 100)}%`, backgroundColor: color }}
        />
      </div>
      <span className="tabular-nums text-xs font-medium" style={{ color }}>{pct(val)}</span>
    </div>
  );
}

interface BarTooltipPayload { name: string; value: number; fill: string }

function BarTooltipContent({ active, payload, label }: {
  active?: boolean;
  payload?: BarTooltipPayload[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#D8D3CD] rounded shadow-sm p-3 text-[10px]">
      <p className="font-semibold text-[#1E2426] mb-1.5">{label}</p>
      {payload.map(p => (
        <div key={p.name} className="flex items-center gap-2 leading-5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.fill }} />
          <span className="text-[#6E7775]">{p.name}</span>
          <span className="font-medium text-[#1E2426] ml-auto pl-3">{Math.round(p.value * 100)}%</span>
        </div>
      ))}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LocationsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [rows, setRows] = React.useState<LocationRow[]>([]);
  const [aioByCountry, setAioByCountry] = React.useState<Record<string, AioCountryStat>>({});
  const [loading, setLoading] = React.useState(true);
  const [days, setDays] = React.useState(30);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/organizations/${org}/brands/${brandId}/locations?days=${days}`)
      .then(r => r.json())
      .then(j => {
        setRows(j.byCountry ?? []);
        setAioByCountry(j.aioByCountry ?? {});
        setLoading(false);
      });
  }, [org, brandId, days]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Laster lokasjonsdata...
      </div>
    );
  }

  const best = rows.length > 0 ? rows[0] : null;
  const worst = rows.length > 1 ? rows[rows.length - 1] : null;
  const avg =
    rows.length > 0
      ? rows.reduce((s, r) => s + r.mentionRate, 0) / rows.length
      : null;

  // Bar chart data
  const barChartData = rows.slice(0, 10).map(r => ({
    name: countryName(r.countryCode),
    "Mention Rate": r.mentionRate,
    "Rec Rate": r.recommendationRate,
  }));

  // AIO table — countries that have AIO scan data
  const aioRows = Object.entries(aioByCountry)
    .filter(([, s]) => s.scans > 0)
    .map(([cc, s]) => ({ cc, ...s }))
    .sort((a, b) => b.aioRate - a.aioRate);

  return (
    <div className="flex flex-col gap-6 max-w-5xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">Steder og markeder</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            {rows.length} markeder sporet · AI-synlighet per land
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex border border-[#D8D3CD] rounded overflow-hidden text-[10px]">
            {[7, 30, 90].map(d => (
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
          <Link
            href={`/app/${org}/brands/${brandId}/google-aio`}
            className="text-xs border border-[#D8D3CD] px-3 py-1.5 rounded text-[#6E7775] hover:border-[#1E2426] transition-colors"
          >
            Google AIO
          </Link>
        </div>
      </div>

      {/* Summary cards */}
      {rows.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white border border-[#D8D3CD] rounded p-4">
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Beste marked</p>
            <p className="text-2xl font-semibold text-[#1A7F5A] mt-1.5 tabular-nums leading-none">
              {pct(best?.mentionRate)}
            </p>
            <p className="text-[10px] text-[#6E7775] mt-1">
              {countryName(best?.countryCode ?? "")}
            </p>
          </div>
          <div className="bg-white border border-[#D8D3CD] rounded p-4">
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Snitt mention rate</p>
            <p className="text-2xl font-semibold text-[#1E2426] mt-1.5 tabular-nums leading-none">
              {pct(avg)}
            </p>
            <p className="text-[10px] text-[#6E7775] mt-1">pa tvers av {rows.length} markeder</p>
          </div>
          <div className="bg-white border border-[#D8D3CD] rounded p-4">
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Svakeste marked</p>
            <p className="text-2xl font-semibold text-[#C0392B] mt-1.5 tabular-nums leading-none">
              {pct(worst?.mentionRate)}
            </p>
            <p className="text-[10px] text-[#6E7775] mt-1">
              {countryName(worst?.countryCode ?? "")}
            </p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {rows.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <p className="text-sm font-medium text-[#1E2426]">Ingen lokasjonsdata enda</p>
          <p className="text-xs text-[#6E7775] mt-1">
            Lokasjonssnapshots opprettes nar prompt-kjøringer inkluderer landsdata.
          </p>
        </div>
      ) : (
        <>
          {/* Location comparison table */}
          <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D8D3CD]">
              <p className="text-xs font-semibold text-[#1E2426]">AI-synlighet etter marked</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                    {[
                      "Marked",
                      "Synlighet",
                      "Rec Rate",
                      "Avg Rang",
                      "SOV",
                      "AIO tilstede",
                      "AIO brand",
                      "Samples",
                    ].map(h => (
                      <th
                        key={h}
                        className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr
                      key={r.countryCode}
                      className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]"
                      style={{ height: 36 }}
                    >
                      <td className="px-4 py-2">
                        <p className="font-medium text-[#1E2426]">{countryName(r.countryCode)}</p>
                        <p className="text-[9px] text-[#6E7775]">{r.countryCode.toUpperCase()}</p>
                      </td>
                      <td className="px-4 py-2">
                        <MentionBar val={r.mentionRate} />
                      </td>
                      <td className="px-4 py-2 tabular-nums">{pct(r.recommendationRate)}</td>
                      <td className="px-4 py-2 tabular-nums text-[#6E7775]">
                        {r.avgRank != null ? `#${r.avgRank.toFixed(1)}` : "—"}
                      </td>
                      <td className="px-4 py-2 tabular-nums">{pct(r.shareOfVoice)}</td>
                      <td className="px-4 py-2 tabular-nums">
                        {r.aioPresenceRate != null ? pct(r.aioPresenceRate) : "—"}
                      </td>
                      <td className="px-4 py-2 tabular-nums">
                        {r.aioMentionRate != null ? pct(r.aioMentionRate) : "—"}
                      </td>
                      <td className="px-4 py-2 tabular-nums text-[#6E7775]">{r.samplesRun}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bar chart: Mention Rate + Rec Rate by location */}
          <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D8D3CD]">
              <p className="text-xs font-semibold text-[#1E2426]">Synlighet etter marked</p>
              <p className="text-[10px] text-[#6E7775] mt-0.5">Mention rate og rec rate per lokasjon</p>
            </div>
            <div className="p-4">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={barChartData}
                  margin={{ top: 4, right: 16, left: -20, bottom: 0 }}
                  barCategoryGap="30%"
                  barGap={2}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F5F2EE" vertical={false} />
                  <XAxis
                    dataKey="name"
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
                  <Tooltip content={<BarTooltipContent />} />
                  <Legend
                    wrapperStyle={{ fontSize: 10, fontFamily: "IBM Plex Mono", paddingTop: 8 }}
                  />
                  <Bar dataKey="Mention Rate" fill="#1A7F5A" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="Rec Rate" fill="#B05E00" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* AIO by location table (only if AIO scan data exists) */}
          {aioRows.length > 0 && (
            <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D8D3CD]">
                <p className="text-xs font-semibold text-[#1E2426]">Google AIO etter marked</p>
                <p className="text-[10px] text-[#6E7775] mt-0.5">
                  Basert pa {aioRows.reduce((s, r) => s + r.scans, 0)} skanninger
                </p>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                    {["Marked", "AIO tilstede", "Brand i AIO", "Gap", "Skanninger"].map(h => (
                      <th
                        key={h}
                        className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {aioRows.map(r => {
                    const gap = r.aioRate - r.brandAioRate;
                    return (
                      <tr
                        key={r.cc}
                        className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]"
                      >
                        <td className="px-4 py-3 font-medium text-[#1E2426]">
                          {countryName(r.cc)}
                        </td>
                        <td className="px-4 py-3 tabular-nums">{pct(r.aioRate)}</td>
                        <td className="px-4 py-3 tabular-nums">
                          <span
                            className="font-medium"
                            style={{ color: r.brandAioRate >= 0.5 ? "#1A7F5A" : r.brandAioRate >= 0.25 ? "#B05E00" : "#C0392B" }}
                          >
                            {pct(r.brandAioRate)}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {gap > 0.05 ? (
                            <span className="text-[#C0392B] font-medium">-{pct(gap)}</span>
                          ) : gap < -0.05 ? (
                            <span className="text-[#1A7F5A] font-medium">+{pct(Math.abs(gap))}</span>
                          ) : (
                            <span className="text-[#6E7775]">~0%</span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#6E7775]">{r.scans}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
