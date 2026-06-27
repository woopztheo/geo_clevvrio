"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { format } from "date-fns";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pct(v: number | null | undefined) {
  if (v == null) return "—";
  return `${Math.round(v * 100)}%`;
}

function mentionColor(v: number) {
  if (v >= 0.66) return "#1A7F5A";
  if (v >= 0.40) return "#B05E00";
  return "#C0392B";
}

function cellBg(v: number | null) {
  if (v == null) return "#F5F2EE";
  if (v >= 0.66) return "#D4EDDA";
  if (v >= 0.40) return "#FFF3CD";
  return "#F8D7DA";
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MentionBar({ val }: { val: number }) {
  const color = mentionColor(val);
  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1 bg-[#F5F2EE] rounded-full overflow-hidden shrink-0">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, val * 100)}%`, backgroundColor: color }} />
      </div>
      <span className="tabular-nums text-xs font-medium" style={{ color }}>{pct(val)}</span>
    </div>
  );
}

function StabilityBar({ v }: { v: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 h-1 bg-[#F5F2EE] rounded-full overflow-hidden">
        <div className="h-full bg-[#1E2426] rounded-full" style={{ width: `${Math.round(v * 100)}%` }} />
      </div>
      <span className="text-[10px] text-[#6E7775] tabular-nums">{Math.round(v * 100)}%</span>
    </div>
  );
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MODEL_NAMES: Record<string, string> = {
  openai: "GPT-4o",
  anthropic: "Claude Opus 4",
  gemini: "Gemini 2.5 Pro",
  meta: "Llama 3.3 70B",
  xai: "Grok 3",
  perplexity: "Perplexity",
};

const MODEL_COLORS: Record<string, string> = {
  openai: "#1A7F5A",
  anthropic: "#B05E00",
  gemini: "#1a4a7f",
  perplexity: "#4a1a7f",
  meta: "#7f1a1a",
  xai: "#4a4a4a",
};

const MODEL_HEADER_BG: Record<string, string> = {
  openai: "#1A7F5A",
  anthropic: "#B05E00",
  gemini: "#1a4a7f",
  perplexity: "#4a1a7f",
  meta: "#7f1a1a",
  xai: "#4a4a4a",
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface ModelStats {
  modelId: string;
  providerKey: string;
  promptCount: number;
  avgMentionRate: number;
  avgRecRate: number;
  avgRank: number | null;
  avgStability: number;
  avgConfidence: number;
  samplesRun: number;
}

interface MatrixCell { mentionRate: number; recRate: number; avgRank: number | null }
interface MatrixPrompt { id: string; text: string; intentType: string | null }

// ─── Custom tooltip ───────────────────────────────────────────────────────────

interface TooltipPayload {
  name: string;
  value: number;
  color: string;
}

function TrendTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#D8D3CD] rounded shadow-sm p-3 text-[10px]">
      <p className="font-semibold text-[#1E2426] mb-1.5">{label}</p>
      {payload.map(p => (
        <div key={p.name} className="flex items-center gap-2 leading-5">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
          <span className="text-[#6E7775]">{p.name}</span>
          <span className="font-medium text-[#1E2426] ml-auto pl-3">{Math.round(p.value * 100)}%</span>
        </div>
      ))}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ModelsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [byModel, setByModel] = React.useState<Record<string, ModelStats>>({});
  const [matrixPrompts, setMatrixPrompts] = React.useState<MatrixPrompt[]>([]);
  const [matrixModels, setMatrixModels] = React.useState<string[]>([]);
  const [matrix, setMatrix] = React.useState<Record<string, Record<string, MatrixCell>>>({});
  const [trendByModel, setTrendByModel] = React.useState<Record<string, { date: string; mentionRate: number }[]>>({});
  const [loading, setLoading] = React.useState(true);
  const [view, setView] = React.useState<"summary" | "matrix">("summary");

  React.useEffect(() => {
    fetch(`/api/organizations/${org}/brands/${brandId}/models`)
      .then(r => r.json())
      .then(j => {
        setByModel(j.byModel ?? {});
        setMatrixPrompts(j.matrixPrompts ?? []);
        setMatrixModels(j.matrixModels ?? []);
        setMatrix(j.matrix ?? {});
        setTrendByModel(j.trendByModel ?? {});
        setLoading(false);
      });
  }, [org, brandId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading model data...
      </div>
    );
  }

  const models = Object.values(byModel).sort((a, b) => b.avgMentionRate - a.avgMentionRate);

  // Build trend chart data — merge all model date points onto one timeline
  const allTrendDates = [...new Set(
    Object.values(trendByModel).flatMap(pts => pts.map(p => p.date.slice(0, 10)))
  )].sort();

  const trendChartData = allTrendDates.map(date => {
    const entry: Record<string, string | number> = {
      date: (() => {
        try { return format(new Date(date), "dd.MM"); } catch { return date; }
      })(),
    };
    for (const [key, pts] of Object.entries(trendByModel)) {
      const match = pts.find(p => p.date.slice(0, 10) === date);
      if (match) entry[key] = match.mentionRate;
    }
    return entry;
  });

  const trendModelKeys = Object.keys(trendByModel);
  const hasTrendData = trendModelKeys.some(k => (trendByModel[k]?.length ?? 0) > 1);

  return (
    <div className="flex flex-col gap-6 max-w-5xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">AI-modeller</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            Slik behandler hver AI-modell merkevaren din på tvers av alle spørsmål
          </p>
        </div>
        <div className="flex border border-[#D8D3CD] rounded overflow-hidden text-[10px]">
          {(["summary", "matrix"] as const).map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1.5 capitalize transition-colors ${
                view === v ? "bg-[#1E2426] text-white" : "text-[#6E7775] hover:bg-[#E8E4DF]"
              }`}
            >
              {v === "summary" ? "Oversikt" : "Matrise"}
            </button>
          ))}
        </div>
      </div>

      {/* Empty state */}
      {models.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <p className="text-sm font-medium text-[#1E2426]">Ingen modelldata enda</p>
          <p className="text-xs text-[#6E7775] mt-1">
            Kjor sporsmal pa tvers av AI-modeller for a se denne oversikten.
          </p>
        </div>
      ) : view === "summary" ? (
        <>
          {/* Model cards — one per model */}
          <div className="grid grid-cols-5 gap-3">
            {models.map((m, i) => {
              const headerBg = MODEL_HEADER_BG[m.providerKey] ?? "#1E2426";
              return (
                <div key={m.providerKey} className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
                  <div className="px-3 py-2" style={{ backgroundColor: headerBg }}>
                    <p className="text-[10px] font-semibold text-white leading-tight">
                      {MODEL_NAMES[m.providerKey] ?? m.providerKey}
                    </p>
                    <p className="text-[9px] text-white/60 mt-0.5">{m.providerKey}</p>
                  </div>
                  <div className="px-3 py-3">
                    <p
                      className="text-2xl font-semibold tabular-nums leading-none"
                      style={{ color: mentionColor(m.avgMentionRate) }}
                    >
                      {pct(m.avgMentionRate)}
                    </p>
                    <p className="text-[9px] text-[#6E7775] mt-0.5">mention rate</p>

                    <div className="mt-2.5 space-y-1.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-[#6E7775]">Rec rate</span>
                        <span className="font-medium text-[#1E2426] tabular-nums">{pct(m.avgRecRate)}</span>
                      </div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-[#6E7775]">Avg rank</span>
                        <span className="font-medium text-[#1E2426] tabular-nums">
                          {m.avgRank != null ? `#${m.avgRank.toFixed(1)}` : "—"}
                        </span>
                      </div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-[#6E7775]">Samples</span>
                        <span className="font-medium text-[#1E2426] tabular-nums">{m.samplesRun}</span>
                      </div>
                    </div>

                    <div className="mt-2.5">
                      <p className="text-[9px] text-[#6E7775] mb-1">Stabilitet</p>
                      <StabilityBar v={m.avgStability} />
                    </div>

                    {i === 0 && (
                      <span className="mt-2 inline-block text-[9px] px-1.5 py-0.5 bg-[#D4EDDA] text-[#1A7F5A] rounded-full font-medium">
                        best
                      </span>
                    )}
                    {i === models.length - 1 && models.length > 1 && (
                      <span className="mt-2 inline-block text-[9px] px-1.5 py-0.5 bg-[#F8D7DA] text-[#C0392B] rounded-full font-medium">
                        weakest
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full comparison table */}
          <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D8D3CD]">
              <p className="text-xs font-semibold text-[#1E2426]">Modellsammenligning — siste evalueringsbatch</p>
              <p className="text-[10px] text-[#6E7775] mt-0.5">Sortert etter mention rate</p>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                  {["Modell", "Sporsmal", "Mention Rate", "Rec Rate", "Avg Rang", "Stabilitet", "Samples", "Trend"].map(h => (
                    <th key={h} className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {models.map((m, i) => (
                  <tr key={m.providerKey} className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: MODEL_COLORS[m.providerKey] ?? "#6E7775" }}
                        />
                        <span className="font-medium text-[#1E2426]">
                          {MODEL_NAMES[m.providerKey] ?? m.providerKey}
                        </span>
                        {i === 0 && (
                          <span className="text-[9px] px-1.5 py-0.5 bg-[#D4EDDA] text-[#1A7F5A] rounded-full font-medium">
                            best
                          </span>
                        )}
                        {i === models.length - 1 && models.length > 1 && (
                          <span className="text-[9px] px-1.5 py-0.5 bg-[#F8D7DA] text-[#C0392B] rounded-full font-medium">
                            weakest
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#6E7775]">{m.promptCount}</td>
                    <td className="px-4 py-3"><MentionBar val={m.avgMentionRate} /></td>
                    <td className="px-4 py-3"><MentionBar val={m.avgRecRate} /></td>
                    <td className="px-4 py-3 tabular-nums text-[#6E7775]">
                      {m.avgRank != null ? `#${m.avgRank.toFixed(1)}` : "—"}
                    </td>
                    <td className="px-4 py-3"><StabilityBar v={m.avgStability} /></td>
                    <td className="px-4 py-3 tabular-nums text-[#6E7775]">{m.samplesRun}</td>
                    <td className="px-4 py-3 tabular-nums text-[#6E7775]">
                      {(() => {
                        const pts = trendByModel[m.providerKey];
                        if (!pts || pts.length < 2) return "—";
                        const first = pts[0].mentionRate;
                        const last = pts[pts.length - 1].mentionRate;
                        const d = last - first;
                        const pp = Math.abs(d * 100).toFixed(1);
                        if (Math.abs(d) < 0.005) return <span className="text-[#6E7775]">flat</span>;
                        return (
                          <span style={{ color: d > 0 ? "#1A7F5A" : "#C0392B" }}>
                            {d > 0 ? "+" : "-"}{pp}pp
                          </span>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Model trend chart */}
          {hasTrendData && (
            <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D8D3CD]">
                <p className="text-xs font-semibold text-[#1E2426]">Mention rate over tid — per modell</p>
                <p className="text-[10px] text-[#6E7775] mt-0.5">Siste 30 dager</p>
              </div>
              <div className="p-4">
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={trendChartData} margin={{ top: 4, right: 16, left: -20, bottom: 0 }}>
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
                    <Tooltip content={<TrendTooltip />} />
                    <Legend
                      formatter={v => MODEL_NAMES[v] ?? v}
                      wrapperStyle={{ fontSize: 10, fontFamily: "IBM Plex Mono", paddingTop: 8 }}
                    />
                    {trendModelKeys.map(key => (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        name={key}
                        stroke={MODEL_COLORS[key] ?? "#6E7775"}
                        strokeWidth={2}
                        dot={false}
                        connectNulls
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <p className="text-[10px] text-[#6E7775]">
            Stabilitet = konsistens i om merkevaren nevnes pa tvers av samples for samme sporsmal. Hoy stabilitet
            betyr at modellen reliabelt inkluderer eller ekskluderer merkevaren. Lav stabilitet betyr at resultater
            varierer per kjoring.
          </p>
        </>
      ) : (
        /* Prompt x Model matrix */
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD]">
            <p className="text-xs font-semibold text-[#1E2426]">Sporsmal x modell — mention rate matrise</p>
            <p className="text-[10px] text-[#6E7775] mt-0.5">
              Hver celle = mention rate for det sporsmalets pa den modellen
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                  <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775] max-w-[240px]">
                    Sporsmal
                  </th>
                  {matrixModels.map(mk => (
                    <th key={mk} className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] min-w-[100px]">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: MODEL_COLORS[mk] ?? "#6E7775" }}
                        />
                        {MODEL_NAMES[mk] ?? mk}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixPrompts.map(p => {
                  const row = matrix[p.id] ?? {};
                  return (
                    <tr key={p.id} className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]">
                      <td className="px-4 py-2.5 max-w-[240px]">
                        <p className="text-[10px] leading-relaxed line-clamp-2 text-[#1E2426]">
                          {p.text.length > 45 ? p.text.slice(0, 45) + "…" : p.text}
                        </p>
                        {p.intentType && (
                          <p className="text-[9px] text-[#6E7775] mt-0.5">{p.intentType}</p>
                        )}
                      </td>
                      {matrixModels.map(mk => {
                        const cell = row[mk];
                        const v = cell?.mentionRate ?? null;
                        return (
                          <td key={mk} className="px-3 py-2.5 tabular-nums">
                            {v != null ? (
                              <span
                                className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold"
                                style={{
                                  backgroundColor: cellBg(v),
                                  color: mentionColor(v),
                                }}
                              >
                                {pct(v)}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#D8D3CD]">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#D8D3CD] bg-[#F5F2EE]">
                  <td className="px-4 py-2.5 text-[10px] font-semibold text-[#1E2426]">
                    Snitt
                  </td>
                  {matrixModels.map(mk => {
                    const colVals = matrixPrompts
                      .map(p => matrix[p.id]?.[mk]?.mentionRate)
                      .filter((v): v is number => v != null);
                    const avg = colVals.length > 0
                      ? colVals.reduce((a, b) => a + b, 0) / colVals.length
                      : null;
                    return (
                      <td key={mk} className="px-3 py-2.5 tabular-nums">
                        {avg != null ? (
                          <span
                            className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold"
                            style={{ backgroundColor: cellBg(avg), color: mentionColor(avg) }}
                          >
                            {pct(avg)}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#D8D3CD]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
