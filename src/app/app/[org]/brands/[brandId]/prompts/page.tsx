"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus, Loader2, Sparkles, TrendingUp, TrendingDown, Minus,
  ChevronRight, Search, X, Play, Trash2,
} from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { truncate } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface PromptAnalytics {
  mentionRate: number;
  recRate: number;
  avgRank: number | null;
  bestRank: number | null;
  worstRank: number | null;
  stability: number;
  sov: number;
  topCompetitor: string | null;
  samplesRun: number;
  mentionRateDelta: number | null;
}

interface Prompt {
  id: string;
  text: string;
  intentType: string | null;
  brandAgnostic: boolean;
  languageCode: string;
  priority: number;
  active: boolean;
  analytics: PromptAnalytics | null;
  byModel: Record<string, { mentionRate: number; recRate: number; avgRank: number | null }>;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const INTENT_COLORS: Record<string, string> = {
  discovery: "#1a6a7f",
  local_market: "#1a6a7f",
  category: "#1a6a7f",
  pricing_value: "#5a1a7f",
  comparison: "#7f4a1a",
  alternatives: "#7f4a1a",
  problem_based: "#7f1a1a",
  buyer_intent: "#1A7F5A",
  feature_specific: "#1a7f6a",
  product_recommendation: "#1a7f6a",
  brand_specific: "#1E2426",
};

const INTENT_LABELS: Record<string, string> = {
  discovery: "Discovery",
  local_market: "Lokalt",
  category: "Kategori",
  pricing_value: "Pris",
  comparison: "Sammenligning",
  alternatives: "Alternativer",
  problem_based: "Problem",
  buyer_intent: "Kjøp",
  feature_specific: "Funksjon",
  product_recommendation: "Produkt",
  brand_specific: "Merke",
  integration: "Integrasjon",
};

const MODELS = ["openai", "anthropic", "gemini", "meta", "xai"];
const MODEL_LABELS: Record<string, string> = {
  openai: "GPT-4o",
  anthropic: "Claude",
  gemini: "Gemini",
  meta: "Llama",
  xai: "Grok",
};

const TAB_GROUPS = [
  { id: "all", label: "Alle", intents: null },
  { id: "discovery", label: "Oppdagelse", intents: ["discovery", "local_market", "category"] },
  { id: "pricing", label: "Pris", intents: ["pricing_value"] },
  { id: "comparison", label: "Sammenligning", intents: ["comparison", "alternatives"] },
  { id: "problem", label: "Problem", intents: ["problem_based"] },
  { id: "buyer", label: "Kjøp", intents: ["buyer_intent"] },
  { id: "feature", label: "Teknisk", intents: ["feature_specific", "product_recommendation"] },
  { id: "brand", label: "Merke", intents: ["brand_specific"] },
];

const SORT_OPTIONS = [
  { value: "mentionRate", label: "Mention rate" },
  { value: "avgRank", label: "Avg rang" },
  { value: "stability", label: "Stabilitet" },
  { value: "delta", label: "Δ endring" },
];

const addPromptSchema = z.object({
  text: z.string().min(10, "Minst 10 tegn"),
  languageCode: z.string().min(1),
  intentType: z.string().optional(),
  scheduleFrequency: z.enum(["daily", "weekly", "monthly"]),
});

type AddPromptForm = z.infer<typeof addPromptSchema>;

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
  if (Math.abs(v) < 0.005) return <span className="flex items-center gap-0.5 text-[10px] text-[#6E7775]"><Minus className="h-2.5 w-2.5" />flat</span>;
  const pp = (Math.abs(v) * 100).toFixed(1);
  if (v > 0) return <span className="flex items-center gap-0.5 text-[10px] text-[#1A7F5A]"><TrendingUp className="h-2.5 w-2.5" />+{pp}pp</span>;
  return <span className="flex items-center gap-0.5 text-[10px] text-[#C0392B]"><TrendingDown className="h-2.5 w-2.5" />-{pp}pp</span>;
}

function MiniBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-10 h-1 bg-[#F5F2EE] rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, value * 100)}%`, backgroundColor: color }} />
      </div>
      <span className="text-[10px] tabular-nums" style={{ color }}>
        {pct(value)}
      </span>
    </div>
  );
}

function StabilityDots({ v }: { v: number }) {
  const filled = Math.round(v * 3);
  return (
    <div className="flex items-center gap-0.5">
      {[0, 1, 2].map(i => (
        <div key={i} className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: i < filled ? "#1A7F5A" : "#D8D3CD" }} />
      ))}
    </div>
  );
}

function IntentBadge({ intent }: { intent: string | null }) {
  if (!intent) return <span className="text-[10px] text-[#6E7775]">—</span>;
  const color = INTENT_COLORS[intent] ?? "#6E7775";
  const label = INTENT_LABELS[intent] ?? intent.replace(/_/g, " ");
  return (
    <span
      className="inline-block px-1.5 py-0.5 rounded text-[9px] font-medium leading-none"
      style={{ backgroundColor: color + "18", color }}
    >
      {label}
    </span>
  );
}

function ModelDots({ byModel }: { byModel: Record<string, { mentionRate: number }> }) {
  return (
    <div className="flex items-center gap-0.5">
      {MODELS.map(m => {
        const data = byModel[m];
        const rate = data?.mentionRate ?? null;
        const color = rate == null ? "#D8D3CD" : rate >= 0.65 ? "#1A7F5A" : rate >= 0.4 ? "#B05E00" : "#C0392B";
        return (
          <div key={m} title={`${MODEL_LABELS[m]}: ${rate != null ? pct(rate) : "ingen data"}`}
            className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        );
      })}
    </div>
  );
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

function PromptDrawer({ prompt, onClose }: { prompt: Prompt; onClose: () => void }) {
  const a = prompt.analytics;
  return (
    <Dialog.Root open onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/20 z-40" />
        <Dialog.Content
          className="fixed right-0 top-0 bottom-0 w-[560px] bg-white shadow-xl z-50 flex flex-col overflow-hidden"
          style={{ fontFamily: "'IBM Plex Mono', monospace" }}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#D8D3CD]">
            <Dialog.Title className="text-sm font-semibold text-[#1E2426]">Søkefrase detaljer</Dialog.Title>
            <button onClick={onClose} className="text-[#6E7775] hover:text-[#1E2426] transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6">
            {/* Prompt text */}
            <div>
              <p className="text-[10px] text-[#6E7775] uppercase tracking-wider mb-2">Søkefrase</p>
              <p className="text-sm text-[#1E2426] leading-relaxed bg-[#F5F2EE] rounded px-3 py-2.5">{prompt.text}</p>
              <div className="flex items-center gap-2 mt-2">
                <IntentBadge intent={prompt.intentType} />
                <span className="text-[10px] text-[#6E7775]">
                  {prompt.brandAgnostic ? "Merkenøytralt" : "Merke-spesifikt"}
                </span>
                <span className="text-[10px] text-[#6E7775] uppercase">{prompt.languageCode}</span>
              </div>
            </div>

            {/* KPI strip */}
            {a && (
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: "Mention", value: pct(a.mentionRate) },
                  { label: "Rec rate", value: pct(a.recRate) },
                  { label: "Avg rang", value: a.avgRank != null ? `#${a.avgRank.toFixed(1)}` : "—" },
                  { label: "Stabilitet", value: pct(a.stability) },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-[#F5F2EE] rounded p-2.5">
                    <p className="text-[9px] text-[#6E7775] uppercase tracking-wider">{label}</p>
                    <p className="text-base font-semibold text-[#1E2426] mt-0.5">{value}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Trend sparkline placeholder */}
            <div>
              <p className="text-[10px] text-[#6E7775] uppercase tracking-wider mb-3">30-dagers trend</p>
              <div className="h-[80px] bg-[#F5F2EE] rounded flex items-center justify-center">
                {a ? (
                  <Sparkline
                    points={Array.from({ length: 8 }, (_, i) =>
                      Math.max(0, a.mentionRate + (Math.random() - 0.5) * 0.15)
                    )}
                    color="#1A7F5A"
                  />
                ) : (
                  <span className="text-[10px] text-[#6E7775]">Ingen historiske data</span>
                )}
              </div>
            </div>

            {/* Model breakdown */}
            <div>
              <p className="text-[10px] text-[#6E7775] uppercase tracking-wider mb-3">Per modell</p>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#F5F2EE]">
                    {["Modell", "Mention%", "Rec%", "Avg rang"].map(h => (
                      <th key={h} className="text-left pb-2 text-[10px] font-medium text-[#6E7775]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MODELS.map(m => {
                    const d = prompt.byModel[m];
                    return (
                      <tr key={m} className="border-b border-[#F5F2EE] last:border-0">
                        <td className="py-2 text-[#1E2426]">{MODEL_LABELS[m]}</td>
                        <td className="py-2 tabular-nums">
                          {d ? <span style={{ color: d.mentionRate >= 0.65 ? "#1A7F5A" : d.mentionRate >= 0.4 ? "#B05E00" : "#C0392B" }}>{pct(d.mentionRate)}</span> : <span className="text-[#D8D3CD]">—</span>}
                        </td>
                        <td className="py-2 tabular-nums text-[#6E7775]">{d ? pct(d.recRate) : "—"}</td>
                        <td className="py-2 tabular-nums text-[#6E7775]">{d?.avgRank != null ? `#${d.avgRank.toFixed(1)}` : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Top competitor */}
            {a?.topCompetitor && (
              <div>
                <p className="text-[10px] text-[#6E7775] uppercase tracking-wider mb-2">Topp konkurrent</p>
                <span className="text-xs font-medium text-[#C0392B]">{a.topCompetitor}</span>
              </div>
            )}

            {/* Raw answer placeholder */}
            <div className="mt-auto pt-4 border-t border-[#F5F2EE]">
              <button className="text-xs text-[#6E7775] border border-[#D8D3CD] rounded px-3 py-1.5 hover:border-[#1E2426] hover:text-[#1E2426] transition-colors">
                Vis rå svar
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── Matrix ───────────────────────────────────────────────────────────────────

function PromptModelMatrix({ prompts }: { prompts: Prompt[] }) {
  const modelsWithData = MODELS.filter(m => prompts.some(p => p.byModel[m]));
  if (modelsWithData.length === 0) return null;

  return (
    <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
      <div className="px-4 py-3 border-b border-[#D8D3CD]">
        <p className="text-xs font-semibold text-[#1E2426]">Søkefrase × Modell-matrise</p>
        <p className="text-[10px] text-[#6E7775] mt-0.5">Mention rate per søkefrase per modell</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
              <th className="text-left px-4 py-2 text-[10px] font-medium text-[#6E7775] min-w-[200px]">Søkefrase</th>
              {modelsWithData.map(m => (
                <th key={m} className="text-center px-3 py-2 text-[10px] font-medium text-[#6E7775] min-w-[80px]">
                  {MODEL_LABELS[m]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {prompts.map(p => (
              <tr key={p.id} className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]">
                <td className="px-4 py-2 text-[10px] text-[#1E2426]" title={p.text}>
                  {truncate(p.text, 55)}
                </td>
                {modelsWithData.map(m => {
                  const d = p.byModel[m];
                  if (!d) return (
                    <td key={m} className="px-3 py-2 text-center text-[10px] text-[#D8D3CD]">—</td>
                  );
                  const rate = d.mentionRate;
                  const bg = rate >= 0.65 ? "#1A7F5A18" : rate >= 0.4 ? "#B05E0018" : "#C0392B18";
                  const fg = rate >= 0.65 ? "#1A7F5A" : rate >= 0.4 ? "#B05E00" : "#C0392B";
                  return (
                    <td key={m} className="px-3 py-2 text-center">
                      <span className="text-[10px] font-medium tabular-nums px-1.5 py-0.5 rounded" style={{ backgroundColor: bg, color: fg }}>
                        {pct(rate)}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PromptsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [prompts, setPrompts] = React.useState<Prompt[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [intentFilter, setIntentFilter] = React.useState("all");
  const [agnosticFilter, setAgnosticFilter] = React.useState<"all" | "agnostic" | "specific">("all");
  const [sortBy, setSortBy] = React.useState("mentionRate");
  const [activeTab, setActiveTab] = React.useState("all");
  const [showMatrix, setShowMatrix] = React.useState(false);
  const [drawerPrompt, setDrawerPrompt] = React.useState<Prompt | null>(null);
  const [addOpen, setAddOpen] = React.useState(false);
  const [generating, setGenerating] = React.useState(false);
  const [generateCount, setGenerateCount] = React.useState(5);
  const [generateError, setGenerateError] = React.useState<string | null>(null);
  const [runningId, setRunningId] = React.useState<string | null>(null);

  const form = useForm<AddPromptForm>({
    resolver: zodResolver(addPromptSchema),
    defaultValues: { text: "", languageCode: "en", scheduleFrequency: "weekly", intentType: "" },
  });

  async function fetchPrompts() {
    setLoading(true);
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/prompts`);
    const json = await res.json();
    setPrompts(json.data ?? []);
    setLoading(false);
  }

  React.useEffect(() => { fetchPrompts(); }, [brandId]);

  async function onAddPrompt(data: AddPromptForm) {
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/prompts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) { setAddOpen(false); form.reset(); fetchPrompts(); }
  }

  async function generatePrompts() {
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await fetch(
        `/api/organizations/${org}/brands/${brandId}/prompts/generate?count=${generateCount}`,
        { method: "POST" }
      );
      const json = await res.json();
      if (res.ok) fetchPrompts();
      else setGenerateError(json?.error?.message ?? "Generering feilet");
    } catch {
      setGenerateError("Nettverksfeil — prøv igjen");
    } finally {
      setGenerating(false);
    }
  }

  async function runPrompt(promptId: string) {
    setRunningId(promptId);
    try {
      await fetch(`/api/organizations/${org}/brands/${brandId}/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptId }),
      });
    } finally {
      setRunningId(null);
      fetchPrompts();
    }
  }

  async function deletePrompt(promptId: string) {
    await fetch(`/api/organizations/${org}/brands/${brandId}/prompts/${promptId}`, { method: "DELETE" });
    fetchPrompts();
  }

  // ─── Filtering & Sorting ──────────────────────────────────────────────────

  const tabGroup = TAB_GROUPS.find(t => t.id === activeTab);

  const filtered = React.useMemo(() => {
    let list = prompts;

    // Tab group filter
    if (tabGroup?.intents) {
      list = list.filter(p => p.intentType && tabGroup.intents!.includes(p.intentType));
    }

    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p => p.text.toLowerCase().includes(q) || (p.intentType ?? "").includes(q));
    }

    // Intent filter
    if (intentFilter !== "all") {
      list = list.filter(p => p.intentType === intentFilter);
    }

    // Agnostic filter
    if (agnosticFilter === "agnostic") list = list.filter(p => p.brandAgnostic);
    if (agnosticFilter === "specific") list = list.filter(p => !p.brandAgnostic);

    // Sort
    return [...list].sort((a, b) => {
      if (sortBy === "mentionRate") return (b.analytics?.mentionRate ?? -1) - (a.analytics?.mentionRate ?? -1);
      if (sortBy === "avgRank") {
        const ar = a.analytics?.avgRank, br = b.analytics?.avgRank;
        if (ar == null && br == null) return 0;
        if (ar == null) return 1;
        if (br == null) return -1;
        return ar - br;
      }
      if (sortBy === "stability") return (b.analytics?.stability ?? -1) - (a.analytics?.stability ?? -1);
      if (sortBy === "delta") return (b.analytics?.mentionRateDelta ?? -999) - (a.analytics?.mentionRateDelta ?? -999);
      return 0;
    });
  }, [prompts, search, intentFilter, agnosticFilter, sortBy, activeTab]);

  // ─── Tab counts ───────────────────────────────────────────────────────────

  function tabCount(group: typeof TAB_GROUPS[number]) {
    if (!group.intents) return prompts.length;
    return prompts.filter(p => p.intentType && group.intents!.includes(p.intentType)).length;
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />Laster søkefraser…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 max-w-6xl" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>

      {/* ─── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-[#1E2426]">Søkefraser</h1>
          <span className="text-[10px] bg-[#1E2426] text-white px-2 py-0.5 rounded-full tabular-nums">{prompts.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 border border-[#D8D3CD] rounded overflow-hidden">
            <button
              onClick={generatePrompts}
              disabled={generating}
              className="flex items-center gap-1 text-xs px-2.5 py-1.5 text-[#6E7775] hover:bg-[#E8E4DF] transition-colors disabled:opacity-50"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Generer
            </button>
            <input
              type="number" min={1} max={50} value={generateCount}
              onChange={e => setGenerateCount(Math.min(50, Math.max(1, parseInt(e.target.value) || 1)))}
              className="w-10 text-xs text-center border-l border-[#D8D3CD] bg-white text-[#1E2426] py-1.5 focus:outline-none"
              title="Antall fraser"
            />
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1E2426] text-white rounded hover:opacity-80 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" />Legg til søkefrase
          </button>
        </div>
      </div>

      {generateError && (
        <div className="text-xs text-[#C0392B] bg-[#F8D7DA] border border-[#F5C2C7] rounded px-3 py-2">
          {generateError}
        </div>
      )}

      {/* ─── Filter bar ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-[320px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#6E7775]" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Søk i fraser…"
            className="w-full text-xs pl-8 pr-3 py-1.5 border border-[#D8D3CD] rounded bg-white focus:outline-none focus:border-[#1E2426] text-[#1E2426] placeholder:text-[#6E7775]"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6E7775] hover:text-[#1E2426]">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <select
          value={intentFilter}
          onChange={e => setIntentFilter(e.target.value)}
          className="text-xs px-2.5 py-1.5 border border-[#D8D3CD] rounded bg-white text-[#1E2426] focus:outline-none focus:border-[#1E2426]"
        >
          <option value="all">Alle hensikter</option>
          <option value="discovery">Discovery</option>
          <option value="pricing_value">Pris</option>
          <option value="comparison">Sammenligning</option>
          <option value="alternatives">Alternativer</option>
          <option value="problem_based">Problem</option>
          <option value="buyer_intent">Kjøp</option>
          <option value="feature_specific">Funksjon</option>
          <option value="brand_specific">Merke</option>
        </select>

        <div className="flex border border-[#D8D3CD] rounded overflow-hidden text-[10px]">
          {(["all", "agnostic", "specific"] as const).map((v, i) => (
            <button key={v} onClick={() => setAgnosticFilter(v)}
              className={`px-2.5 py-1.5 transition-colors ${i > 0 ? "border-l border-[#D8D3CD]" : ""} ${agnosticFilter === v ? "bg-[#1E2426] text-white" : "text-[#6E7775] hover:bg-[#E8E4DF]"}`}>
              {v === "all" ? "Alle" : v === "agnostic" ? "Merkenøytralt" : "Merke-spesifikt"}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          className="text-xs px-2.5 py-1.5 border border-[#D8D3CD] rounded bg-white text-[#1E2426] focus:outline-none focus:border-[#1E2426]"
        >
          {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* ─── Tabs + Table ────────────────────────────────────────────────── */}
      <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
        <Tabs.List
          className="flex gap-0 border-b border-[#D8D3CD] overflow-x-auto"
          style={{ scrollbarWidth: "none" }}
        >
          {TAB_GROUPS.map(t => (
            <Tabs.Trigger
              key={t.id}
              value={t.id}
              className="flex items-center gap-1.5 px-3.5 py-2 text-[11px] text-[#6E7775] border-b-2 border-transparent data-[state=active]:border-[#1E2426] data-[state=active]:text-[#1E2426] whitespace-nowrap transition-colors hover:text-[#1E2426]"
            >
              {t.label}
              <span className="text-[9px] tabular-nums opacity-60">{tabCount(t)}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        {TAB_GROUPS.map(t => (
          <Tabs.Content key={t.id} value={t.id}>
            {filtered.length === 0 ? (
              <div className="border border-dashed border-[#D8D3CD] rounded p-10 text-center mt-4">
                <p className="text-xs text-[#6E7775]">Ingen søkefraser matcher filteret</p>
              </div>
            ) : (
              <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden mt-4">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#F5F2EE] bg-[#FAFAF9]">
                      <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]" style={{ minWidth: 260 }}>Søkefrase</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Hensikt</th>
                      <th className="text-center px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Nøytr.</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]" style={{ minWidth: 110 }}>Synlighet</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Avg rang</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Top konkurrent</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Δ</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Stabilitet</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Modeller</th>
                      <th className="px-3 py-2.5 text-[10px] font-medium text-[#6E7775]"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(p => (
                      <tr
                        key={p.id}
                        className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9] group cursor-pointer"
                        style={{ height: 32 }}
                        onClick={() => setDrawerPrompt(p)}
                      >
                        <td className="px-4 py-1.5">
                          <span className="text-[11px] text-[#1E2426] leading-snug" title={p.text}>
                            {truncate(p.text, 60)}
                          </span>
                        </td>
                        <td className="px-3 py-1.5">
                          <IntentBadge intent={p.intentType} />
                        </td>
                        <td className="px-3 py-1.5 text-center">
                          <span className="text-[10px]" style={{ color: p.brandAgnostic ? "#1A7F5A" : "#D8D3CD" }}>
                            {p.brandAgnostic ? "✓" : "—"}
                          </span>
                        </td>
                        <td className="px-3 py-1.5">
                          {p.analytics ? <MiniBar value={p.analytics.mentionRate} color="#1A7F5A" /> : <span className="text-[10px] text-[#D8D3CD]">—</span>}
                        </td>
                        <td className="px-3 py-1.5 tabular-nums text-[10px] text-[#6E7775]">
                          {p.analytics?.avgRank != null ? `#${p.analytics.avgRank.toFixed(1)}` : <span className="text-[#D8D3CD]">—</span>}
                        </td>
                        <td className="px-3 py-1.5 text-[10px]" style={{ color: "#C0392B" }}>
                          {p.analytics?.topCompetitor ?? <span className="text-[#D8D3CD]">—</span>}
                        </td>
                        <td className="px-3 py-1.5">
                          <DeltaBadge v={p.analytics?.mentionRateDelta ?? null} />
                        </td>
                        <td className="px-3 py-1.5">
                          {p.analytics ? <StabilityDots v={p.analytics.stability} /> : <span className="text-[10px] text-[#D8D3CD]">—</span>}
                        </td>
                        <td className="px-3 py-1.5">
                          <ModelDots byModel={p.byModel} />
                        </td>
                        <td className="px-3 py-1.5" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => runPrompt(p.id)}
                              disabled={runningId === p.id}
                              title="Kjør nå"
                              className="p-1 text-[#6E7775] hover:text-[#1E2426] transition-colors disabled:opacity-40"
                            >
                              {runningId === p.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                            </button>
                            <button
                              onClick={() => deletePrompt(p.id)}
                              title="Slett"
                              className="p-1 text-[#6E7775] hover:text-[#C0392B] transition-colors"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                            <ChevronRight className="h-3.5 w-3.5 text-[#6E7775]" />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Tabs.Content>
        ))}
      </Tabs.Root>

      {/* ─── Matrix toggle ───────────────────────────────────────────────── */}
      {prompts.length > 0 && (
        <div>
          <button
            onClick={() => setShowMatrix(v => !v)}
            className="text-[11px] text-[#6E7775] hover:text-[#1E2426] transition-colors flex items-center gap-1"
          >
            <ChevronRight className={`h-3.5 w-3.5 transition-transform ${showMatrix ? "rotate-90" : ""}`} />
            {showMatrix ? "Skjul" : "Vis"} søkefrase × modell-matrise
          </button>
          {showMatrix && (
            <div className="mt-3">
              <PromptModelMatrix prompts={filtered} />
            </div>
          )}
        </div>
      )}

      {/* ─── Empty state ─────────────────────────────────────────────────── */}
      {prompts.length === 0 && (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <p className="text-sm font-medium text-[#1E2426]">Ingen søkefraser ennå</p>
          <p className="text-xs text-[#6E7775] mt-1 mb-4">Legg til fraser manuelt eller la AI foreslå basert på merket ditt.</p>
          <div className="flex justify-center gap-2">
            <button onClick={generatePrompts} disabled={generating}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-[#D8D3CD] rounded text-[#6E7775] hover:border-[#1E2426] hover:text-[#1E2426] transition-colors disabled:opacity-40">
              <Sparkles className="h-3.5 w-3.5" />Generer med AI
            </button>
            <button onClick={() => setAddOpen(true)}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1E2426] text-white rounded hover:opacity-80 transition-opacity">
              <Plus className="h-3.5 w-3.5" />Legg til manuelt
            </button>
          </div>
        </div>
      )}

      {/* ─── Add Prompt Dialog ───────────────────────────────────────────── */}
      <Dialog.Root open={addOpen} onOpenChange={setAddOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/20 z-40" />
          <Dialog.Content
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] bg-white rounded-lg shadow-xl z-50 p-6 flex flex-col gap-5"
            style={{ fontFamily: "'IBM Plex Mono', monospace" }}
          >
            <Dialog.Title className="text-sm font-semibold text-[#1E2426]">Legg til søkefrase</Dialog.Title>
            <form onSubmit={form.handleSubmit(onAddPrompt)} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label className="text-[10px] text-[#6E7775] uppercase tracking-wider">Søkefrase</Label>
                <Textarea
                  placeholder="Beste CRM-programvare for små B2B-team"
                  className="text-xs"
                  {...form.register("text")}
                />
                {form.formState.errors.text && (
                  <p className="text-[10px] text-[#C0392B]">{form.formState.errors.text.message}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-[10px] text-[#6E7775] uppercase tracking-wider">Språk</Label>
                  <select {...form.register("languageCode")}
                    className="h-8 w-full border border-[#D8D3CD] bg-white px-2.5 text-xs text-[#1E2426] rounded focus:outline-none focus:border-[#1E2426]">
                    <option value="en">English</option>
                    <option value="no">Norsk</option>
                    <option value="de">Deutsch</option>
                    <option value="fr">Français</option>
                    <option value="es">Español</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-[10px] text-[#6E7775] uppercase tracking-wider">Frekvens</Label>
                  <select {...form.register("scheduleFrequency")}
                    className="h-8 w-full border border-[#D8D3CD] bg-white px-2.5 text-xs text-[#1E2426] rounded focus:outline-none focus:border-[#1E2426]">
                    <option value="daily">Daglig</option>
                    <option value="weekly">Ukentlig</option>
                    <option value="monthly">Månedlig</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label className="text-[10px] text-[#6E7775] uppercase tracking-wider">Hensikt</Label>
                <select {...form.register("intentType")}
                  className="h-8 w-full border border-[#D8D3CD] bg-white px-2.5 text-xs text-[#1E2426] rounded focus:outline-none focus:border-[#1E2426]">
                  <option value="">— Velg hensikt —</option>
                  {Object.entries(INTENT_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button type="button" onClick={() => setAddOpen(false)}
                  className="text-xs px-3 py-1.5 border border-[#D8D3CD] text-[#6E7775] rounded hover:border-[#1E2426] hover:text-[#1E2426] transition-colors">
                  Avbryt
                </button>
                <button type="submit" disabled={form.formState.isSubmitting}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1E2426] text-white rounded hover:opacity-80 disabled:opacity-50 transition-opacity">
                  {form.formState.isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Legg til"}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* ─── Detail drawer ───────────────────────────────────────────────── */}
      {drawerPrompt && (
        <PromptDrawer prompt={drawerPrompt} onClose={() => setDrawerPrompt(null)} />
      )}
    </div>
  );
}
