"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Loader2,
  Play,
  CheckCircle,
  XCircle,
  ChevronRight,
  Search,
  ExternalLink,
} from "lucide-react";
import { format } from "date-fns";

// ─── Types ────────────────────────────────────────────────────────────────────

interface AnswerAnalysis {
  id: string;
  brandMentioned: boolean;
  brandRank: number | null;
  brandRecommended: boolean;
  sentiment: string | null;
  competitorsMentionedJson: string[] | null;
  citationsJson: { url: string; title?: string }[] | null;
  sourceDomainsJson: string[] | null;
  confidenceScore: number | null;
  competitorRanksJson: Record<string, number> | null;
}

interface RunRow {
  run: {
    id: string;
    promptId: string;
    model: string | null;
    batchId: string | null;
    sampleIndex: number;
    runStartedAt: string | null;
    runCompletedAt: string | null;
    latencyMs: number | null;
    executionCountry: string | null;
    status: string;
    rawAnswer: string | null;
    errorMessage: string | null;
    costUsd: number | null;
    createdAt: string;
  };
  analysis: AnswerAnalysis | null;
  promptText: string | null;
  promptLanguage: string | null;
}

interface Batch {
  id: string;
  status: string;
  totalPlanned: number;
  completedCount: number;
  failedCount: number;
  samplesPerModel: number;
  modelsJson: { key: string; name: string; modelId: string }[] | null;
  startedAt: string;
  completedAt: string | null;
  overallMentionRate: number | null;
  overallRecommendationRate: number | null;
  overallAvgRank: number | null;
  shareOfAiVoice: number | null;
  createdAt: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PROVIDER_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  openai: { bg: "#D1FAE5", text: "#1A7F5A", label: "OpenAI" },
  anthropic: { bg: "#FFF3CD", text: "#B05E00", label: "Anthropic" },
  gemini: { bg: "#DBEAFE", text: "#1a4a7f", label: "Gemini" },
  perplexity: { bg: "#EDE9FE", text: "#4a1a7f", label: "Perplexity" },
  meta: { bg: "#FEE2E2", text: "#7f1a1a", label: "Meta" },
  xai: { bg: "#F5F2EE", text: "#1E2426", label: "xAI" },
  mock: { bg: "#F5F2EE", text: "#6E7775", label: "Mock" },
};

const SENTIMENT_BADGE: Record<string, string> = {
  positive: "bg-[#D1FAE5] text-[#1A7F5A] border border-[#A7F3D0]",
  neutral: "bg-[#F5F2EE] text-[#6E7775] border border-[#D8D3CD]",
  mixed: "bg-[#FFF3CD] text-[#B05E00] border border-[#FFE69C]",
  negative: "bg-[#FEE2E2] text-[#C0392B] border border-[#FCA5A5]",
};

const SENTIMENT_LABEL: Record<string, string> = {
  positive: "Positiv",
  neutral: "Nøytral",
  mixed: "Blandet",
  negative: "Negativ",
};

const BATCH_STATUS_BADGE: Record<string, string> = {
  completed: "bg-[#D1FAE5] text-[#1A7F5A] border border-[#A7F3D0]",
  running: "bg-[#FFF3CD] text-[#B05E00] border border-[#FFE69C]",
  failed: "bg-[#FEE2E2] text-[#C0392B] border border-[#FCA5A5]",
  pending: "bg-[#F5F2EE] text-[#6E7775] border border-[#D8D3CD]",
};

const BATCH_STATUS_LABEL: Record<string, string> = {
  completed: "Fullfort",
  running: "Kjorer",
  failed: "Feilet",
  pending: "Venter",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pct(v: number | null | undefined): string {
  if (v == null) return "—";
  return `${Math.round(v * 100)}%`;
}

function providerFromModel(model: string | null): string {
  if (!model) return "mock";
  const m = model.toLowerCase();
  if (m.includes("gpt") || m.includes("openai")) return "openai";
  if (m.includes("claude") || m.includes("anthropic")) return "anthropic";
  if (m.includes("gemini") || m.includes("google")) return "gemini";
  if (m.includes("llama") || m.includes("meta")) return "meta";
  if (m.includes("grok") || m.includes("xai") || m.includes("x-ai")) return "xai";
  if (m.includes("perplexity")) return "perplexity";
  return "mock";
}

function ProviderBadge({ model }: { model: string | null }) {
  const key = providerFromModel(model);
  const cfg = PROVIDER_COLORS[key] ?? PROVIDER_COLORS.mock;
  const label = model ? model.split("/").pop()?.slice(0, 20) ?? cfg.label : cfg.label;
  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border border-[#D8D3CD]"
      style={{ background: cfg.bg, color: cfg.text }}
    >
      {label}
    </span>
  );
}

function BoolDot({ value }: { value: boolean }) {
  return (
    <span className={`inline-block w-2 h-2 rounded-full ${value ? "bg-[#1A7F5A]" : "bg-[#C0392B]"}`} />
  );
}

// ─── Raw Answer Drawer ────────────────────────────────────────────────────────

function RawAnswerDrawer({ row }: { row: RunRow | null }) {
  if (!row) return null;

  const { run, analysis, promptText } = row;
  const key = providerFromModel(run.model);
  const provCfg = PROVIDER_COLORS[key] ?? PROVIDER_COLORS.mock;

  return (
    <Dialog.Content
      className="fixed inset-y-0 right-0 w-[560px] bg-white border-l border-[#D8D3CD] flex flex-col z-50 shadow-2xl"
      style={{ fontFamily: "'IBM Plex Mono', monospace" }}
    >
      <Dialog.Close className="absolute top-4 right-4 text-[#6E7775] hover:text-[#1E2426] transition-colors text-xs">
        ESC
      </Dialog.Close>

      {/* Header */}
      <div className="px-6 py-5 border-b border-[#D8D3CD]">
        <div className="flex items-center gap-2 mb-2">
          <span
            className="text-[10px] px-2 py-0.5 rounded border border-[#D8D3CD]"
            style={{ background: provCfg.bg, color: provCfg.text }}
          >
            {provCfg.label}
          </span>
          {run.runStartedAt && (
            <span className="text-[10px] text-[#6E7775]">
              {format(new Date(run.runStartedAt), "dd.MM.yyyy HH:mm")}
            </span>
          )}
          {run.latencyMs && (
            <span className="text-[10px] text-[#6E7775]">
              {(run.latencyMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
        <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-1">Søkefrase</p>
        <div className="bg-[#F5F2EE] rounded px-3 py-2 text-xs text-[#1E2426] leading-relaxed">
          {promptText ?? "—"}
        </div>
      </div>

      {/* Raw answer */}
      <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
        <div>
          <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-2">AI-svar (rå)</p>
          {run.rawAnswer ? (
            <pre
              className="text-[10px] text-[#1E2426] bg-[#F5F2EE] rounded p-3 whitespace-pre-wrap break-words leading-relaxed overflow-y-auto"
              style={{ maxHeight: "40vh" }}
            >
              {run.rawAnswer}
            </pre>
          ) : run.status === "failed" ? (
            <div className="text-xs text-[#C0392B] bg-[#FEE2E2] rounded px-3 py-2">
              {run.errorMessage ?? "Ukjent feil"}
            </div>
          ) : (
            <p className="text-xs text-[#6E7775]">Intet svar tilgjengelig</p>
          )}
        </div>

        {analysis && (
          <div>
            <p className="text-[10px] text-[#6E7775] uppercase tracking-wide mb-3">Analyse</p>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div className="bg-[#F5F2EE] rounded p-2.5">
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">Brand nevnt</p>
                <div className="flex items-center gap-1.5">
                  <BoolDot value={analysis.brandMentioned} />
                  <span className="text-xs font-medium text-[#1E2426]">
                    {analysis.brandMentioned ? "Ja" : "Nei"}
                  </span>
                </div>
              </div>
              <div className="bg-[#F5F2EE] rounded p-2.5">
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">Brand rang</p>
                <span className="text-xs font-semibold text-[#1E2426] tabular-nums">
                  {analysis.brandRank != null ? `#${analysis.brandRank}` : "—"}
                </span>
              </div>
              <div className="bg-[#F5F2EE] rounded p-2.5">
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">Anbefalt</p>
                <div className="flex items-center gap-1.5">
                  <BoolDot value={analysis.brandRecommended} />
                  <span className="text-xs font-medium text-[#1E2426]">
                    {analysis.brandRecommended ? "Ja" : "Nei"}
                  </span>
                </div>
              </div>
              <div className="bg-[#F5F2EE] rounded p-2.5">
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">Sentiment</p>
                {analysis.sentiment ? (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${SENTIMENT_BADGE[analysis.sentiment] ?? SENTIMENT_BADGE.neutral}`}
                  >
                    {SENTIMENT_LABEL[analysis.sentiment] ?? analysis.sentiment}
                  </span>
                ) : (
                  <span className="text-xs text-[#6E7775]">—</span>
                )}
              </div>
            </div>

            {analysis.competitorsMentionedJson && analysis.competitorsMentionedJson.length > 0 && (
              <div className="mb-3">
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1.5">Konkurrenter nevnt</p>
                <p className="text-xs text-[#1E2426]">
                  {analysis.competitorsMentionedJson.join(", ")}
                </p>
              </div>
            )}

            {analysis.sourceDomainsJson && analysis.sourceDomainsJson.length > 0 && (
              <div className="mb-3">
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1.5">Kildedomener</p>
                <div className="flex flex-wrap gap-1">
                  {analysis.sourceDomainsJson.map((d) => (
                    <span
                      key={d}
                      className="text-[10px] px-1.5 py-0.5 bg-[#F5F2EE] border border-[#D8D3CD] rounded text-[#1E2426]"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {analysis.citationsJson && analysis.citationsJson.length > 0 && (
              <div>
                <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1.5">Siteringer</p>
                <div className="space-y-1">
                  {analysis.citationsJson.map((c, i) => (
                    <a
                      key={i}
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[10px] text-[#6E7775] hover:text-[#1E2426] transition-colors break-all"
                    >
                      <ExternalLink className="h-2.5 w-2.5 flex-shrink-0" />
                      {c.title ?? c.url}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Cost */}
        {run.costUsd != null && (
          <div className="border-t border-[#F5F2EE] pt-3">
            <p className="text-[10px] text-[#6E7775]">
              Kostnad:{" "}
              <span className="text-[#1E2426] font-medium">
                ${run.costUsd.toFixed(5)}
              </span>
            </p>
          </div>
        )}
      </div>
    </Dialog.Content>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function RunsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [batches, setBatches] = React.useState<Batch[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Runs state
  const [runs, setRuns] = React.useState<RunRow[]>([]);
  const [runsLoading, setRunsLoading] = React.useState(false);
  const [selectedBatchId, setSelectedBatchId] = React.useState<string>("latest");

  // Drawer
  const [selectedRun, setSelectedRun] = React.useState<RunRow | null>(null);

  // Filters
  const [searchPrompt, setSearchPrompt] = React.useState("");
  const [filterModel, setFilterModel] = React.useState("all");
  const [filterStatus, setFilterStatus] = React.useState("all");
  const [filterMentioned, setFilterMentioned] = React.useState("all");

  // Live run state
  const [running, setRunning] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [progressTotal, setProgressTotal] = React.useState(0);
  const [progressModel, setProgressModel] = React.useState("");
  const [progressPrompt, setProgressPrompt] = React.useState("");
  const [phase, setPhase] = React.useState<"running" | "analysing" | "idle">("idle");
  const [runError, setRunError] = React.useState<string | null>(null);

  async function fetchBatches() {
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/batches`);
    const j = await res.json();
    const batchList: Batch[] = j.data ?? [];
    setBatches(batchList);
    // Auto-select latest completed batch
    if (batchList.length > 0) {
      const latest = batchList.find((b) => b.status !== "running") ?? batchList[0];
      setSelectedBatchId(latest.id);
    }
    setLoading(false);
  }

  async function fetchRuns(batchId: string) {
    setRunsLoading(true);
    const res = await fetch(
      `/api/organizations/${org}/brands/${brandId}/runs?batchId=${batchId}`
    );
    const j = await res.json();
    setRuns(j.data ?? []);
    setRunsLoading(false);
  }

  React.useEffect(() => {
    fetchBatches();
  }, [org, brandId]);

  React.useEffect(() => {
    if (selectedBatchId && selectedBatchId !== "latest") {
      fetchRuns(selectedBatchId);
    } else if (batches.length > 0) {
      const latest = batches[0];
      fetchRuns(latest.id);
    }
  }, [selectedBatchId, batches.length]);

  async function runAll() {
    setRunning(true);
    setRunError(null);
    setProgress(0);
    setProgressTotal(0);
    setPhase("running");

    try {
      const res = await fetch(
        `/api/organizations/${org}/brands/${brandId}/runs/run-all`,
        { method: "POST" }
      );
      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.type === "start") {
              setProgressTotal(event.total);
            } else if (event.type === "progress") {
              setProgress(event.completed);
              setProgressTotal(event.total);
              if (event.modelName) setProgressModel(event.modelName);
              if (event.promptText) setProgressPrompt(event.promptText);
            } else if (event.type === "analysing") {
              setPhase("analysing");
            } else if (event.type === "done") {
              setRunning(false);
              setPhase("idle");
              fetchBatches();
            } else if (event.type === "error") {
              setRunError(event.message ?? "Kjoring feilet");
              setRunning(false);
              setPhase("idle");
            }
          } catch {
            // malformed event
          }
        }
      }
    } catch {
      setRunError("Nettverksfeil — prøv igjen");
      setRunning(false);
      setPhase("idle");
    }
  }

  // Distinct models from runs
  const allModels = React.useMemo(() => {
    const seen = new Set<string>();
    runs.forEach((r) => {
      if (r.run.model) seen.add(r.run.model);
    });
    return Array.from(seen);
  }, [runs]);

  // Filtered runs
  const filteredRuns = React.useMemo(() => {
    return runs.filter((r) => {
      if (filterModel !== "all" && r.run.model !== filterModel) return false;
      if (filterStatus !== "all" && r.run.status !== filterStatus) return false;
      if (filterMentioned === "mentioned" && !r.analysis?.brandMentioned) return false;
      if (filterMentioned === "absent" && r.analysis?.brandMentioned) return false;
      if (searchPrompt.trim()) {
        const q = searchPrompt.toLowerCase();
        if (!(r.promptText ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [runs, filterModel, filterStatus, filterMentioned, searchPrompt]);

  const selectedBatch = batches.find((b) => b.id === selectedBatchId) ?? batches[0];

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Laster evalueringer…
      </div>
    );
  }

  return (
    <Dialog.Root
      open={!!selectedRun}
      onOpenChange={(open) => { if (!open) setSelectedRun(null); }}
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
                Evalueringer og beviser
              </h1>
              {batches.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 bg-[#F5F2EE] border border-[#D8D3CD] text-[#6E7775] rounded">
                  {batches.length} runder
                </span>
              )}
            </div>
            <p className="text-xs text-[#6E7775] mt-0.5">
              {batches.length > 0
                ? `Siste kjoring: ${format(new Date(batches[0].startedAt), "dd.MM.yyyy HH:mm")}`
                : "Ingen evalueringer ennå"}
            </p>
          </div>
          <button
            onClick={runAll}
            disabled={running}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1E2426] text-white rounded hover:bg-[#2E3436] transition-colors disabled:opacity-60"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {phase === "running"
              ? `${progress}/${progressTotal} kjort`
              : phase === "analysing"
              ? "Beregner…"
              : "Kjor alle fraser"}
          </button>
        </div>

        {/* Progress bar */}
        {running && (
          <div className="bg-white border border-[#D8D3CD] rounded p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#1E2426] font-medium">
                {phase === "running"
                  ? `${progress} / ${progressTotal} samples fullfort`
                  : "Beregner aggregater…"}
              </span>
              {phase === "running" && progressTotal > 0 && (
                <span className="text-[#6E7775] tabular-nums">
                  {Math.round((progress / progressTotal) * 100)}%
                </span>
              )}
            </div>
            <div className="h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1E2426] rounded-full transition-all duration-500"
                style={{
                  width:
                    phase !== "running"
                      ? "100%"
                      : progressTotal > 0
                      ? `${Math.round((progress / progressTotal) * 100)}%`
                      : "2%",
                }}
              />
            </div>
            {phase === "running" && progressModel && (
              <p className="text-[10px] text-[#6E7775] truncate">
                <span className="font-medium text-[#1E2426]">{progressModel}</span>
                {progressPrompt ? ` — ${progressPrompt}` : ""}
              </p>
            )}
          </div>
        )}

        {runError && (
          <div className="text-xs bg-[#FEE2E2] border border-[#FCA5A5] text-[#C0392B] rounded px-3 py-2">
            {runError}
          </div>
        )}

        {/* No batches */}
        {batches.length === 0 && !running && (
          <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
            <p className="text-sm font-medium text-[#1E2426]">Ingen evalueringsrunder ennå</p>
            <p className="text-xs text-[#6E7775] mt-1 mb-4">
              Kjor alle fraser på tvers av modeller og samples for å måle AI-synlighet.
            </p>
            <button
              onClick={runAll}
              disabled={running}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1E2426] text-white rounded hover:bg-[#2E3436] transition-colors mx-auto"
            >
              <Play className="h-3.5 w-3.5" />
              Kjor alle fraser
            </button>
          </div>
        )}

        {/* ─── Evaluation Batches Section ─── */}
        {batches.length > 0 && (
          <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
            <div className="px-4 py-3 bg-[#FAFAF9] border-b border-[#D8D3CD] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold text-[#1E2426]">Evalueringsrunder</p>
                <span className="text-[10px] px-1.5 py-0.5 bg-[#F5F2EE] border border-[#D8D3CD] text-[#6E7775] rounded">
                  {batches.length}
                </span>
              </div>
            </div>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F5F2EE]">
                  <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775] w-8">#</th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Dato</th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Status</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Fraser</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Fullfort</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Mention</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Rec</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">Avg rang</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-medium text-[#6E7775]">SOV</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {batches.map((batch, i) => {
                  const isSelected = selectedBatchId === batch.id;
                  return (
                    <tr
                      key={batch.id}
                      onClick={() => setSelectedBatchId(batch.id)}
                      className={`border-b border-[#F5F2EE] last:border-0 cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-[#F5F2EE]"
                          : "hover:bg-[#FAFAF9]"
                      }`}
                    >
                      <td className="px-4 py-2.5 text-[#6E7775] tabular-nums">
                        {batches.length - i}
                      </td>
                      <td className="px-4 py-2.5 text-[#1E2426]">
                        {format(new Date(batch.startedAt), "dd.MM.yyyy HH:mm")}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                            BATCH_STATUS_BADGE[batch.status] ?? BATCH_STATUS_BADGE.pending
                          }`}
                        >
                          {batch.status === "running" && (
                            <Loader2 className="inline h-2.5 w-2.5 animate-spin mr-1" />
                          )}
                          {BATCH_STATUS_LABEL[batch.status] ?? batch.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#6E7775]">
                        {batch.totalPlanned}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#6E7775]">
                        {batch.completedCount}
                        {batch.failedCount > 0 && (
                          <span className="text-[#C0392B] ml-1">
                            ({batch.failedCount} feil)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                        {pct(batch.overallMentionRate)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium">
                        {pct(batch.overallRecommendationRate)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#6E7775]">
                        {batch.overallAvgRank != null
                          ? `#${batch.overallAvgRank.toFixed(1)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#6E7775]">
                        {pct(batch.shareOfAiVoice)}
                      </td>
                      <td className="px-4 py-2.5">
                        <ChevronRight
                          className={`h-3.5 w-3.5 transition-transform ${
                            isSelected ? "rotate-90 text-[#1E2426]" : "text-[#D8D3CD]"
                          }`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ─── Run Evidence Section ─── */}
        {batches.length > 0 && (
          <div>
            {/* Filter bar */}
            <div className="flex items-center gap-3 mb-3 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[#6E7775]" />
                <input
                  type="text"
                  placeholder="Søk på søkefrase…"
                  value={searchPrompt}
                  onChange={(e) => setSearchPrompt(e.target.value)}
                  className="w-full pl-7 pr-3 py-1.5 text-xs border border-[#D8D3CD] rounded bg-white focus:outline-none focus:border-[#1E2426] text-[#1E2426] placeholder:text-[#6E7775]"
                />
              </div>

              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="text-xs border border-[#D8D3CD] rounded px-2 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#6E7775]"
              >
                {batches.map((b, i) => (
                  <option key={b.id} value={b.id}>
                    Runde {batches.length - i} — {format(new Date(b.startedAt), "dd.MM.yyyy")}
                  </option>
                ))}
              </select>

              <select
                value={filterModel}
                onChange={(e) => setFilterModel(e.target.value)}
                className="text-xs border border-[#D8D3CD] rounded px-2 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#6E7775]"
              >
                <option value="all">Alle modeller</option>
                {allModels.map((m) => (
                  <option key={m} value={m}>
                    {m.split("/").pop()}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="text-xs border border-[#D8D3CD] rounded px-2 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#6E7775]"
              >
                <option value="all">Alle statuser</option>
                <option value="completed">Fullfort</option>
                <option value="failed">Feilet</option>
              </select>

              <select
                value={filterMentioned}
                onChange={(e) => setFilterMentioned(e.target.value)}
                className="text-xs border border-[#D8D3CD] rounded px-2 py-1.5 bg-white focus:outline-none focus:border-[#1E2426] text-[#6E7775]"
              >
                <option value="all">Brand: alle</option>
                <option value="mentioned">Brand nevnt</option>
                <option value="absent">Brand fraværende</option>
              </select>
            </div>

            {/* Table */}
            <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
              <div className="px-4 py-3 bg-[#FAFAF9] border-b border-[#D8D3CD] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-[#1E2426]">Bevislogg</p>
                  {selectedBatch && (
                    <span className="text-[10px] text-[#6E7775]">
                      Runde {format(new Date(selectedBatch.startedAt), "dd.MM.yyyy")}
                    </span>
                  )}
                </div>
                {runsLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin text-[#6E7775]" />
                ) : (
                  <span className="text-[10px] text-[#6E7775]">
                    {filteredRuns.length} av {runs.length} rader
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#F5F2EE]">
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[110px]">Tidspunkt</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775]">Sokefrase</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[130px]">Modell</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[50px]">Land</th>
                      <th className="text-center px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[70px]">Nevnt</th>
                      <th className="text-center px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[60px]">Rang</th>
                      <th className="text-center px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[70px]">Anbefalt</th>
                      <th className="text-right px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[70px]">Konk.</th>
                      <th className="text-left px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[80px]">Sentiment</th>
                      <th className="text-right px-3 py-2.5 text-[10px] font-medium text-[#6E7775] w-[60px]">Latens</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {runsLoading ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-8 text-center">
                          <Loader2 className="h-4 w-4 animate-spin text-[#6E7775] mx-auto" />
                        </td>
                      </tr>
                    ) : filteredRuns.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="px-4 py-8 text-center text-xs text-[#6E7775]">
                          Ingen kjøringer samsvarer med filtrene.
                        </td>
                      </tr>
                    ) : (
                      filteredRuns.map((row) => {
                        const { run, analysis, promptText } = row;
                        const ts = run.runStartedAt ?? run.createdAt;
                        const competitorCount =
                          analysis?.competitorsMentionedJson?.length ?? 0;

                        return (
                          <tr
                            key={run.id}
                            onClick={() => setSelectedRun(row)}
                            className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9] cursor-pointer"
                            style={{ height: "32px" }}
                          >
                            <td className="px-3 py-1.5 tabular-nums text-[#6E7775] whitespace-nowrap text-[10px]">
                              {format(new Date(ts), "dd.MM HH:mm")}
                            </td>
                            <td className="px-3 py-1.5 text-[#1E2426] max-w-[260px]">
                              <span className="truncate block">
                                {(promptText ?? "—").slice(0, 60)}
                                {(promptText ?? "").length > 60 ? "…" : ""}
                              </span>
                            </td>
                            <td className="px-3 py-1.5">
                              <ProviderBadge model={run.model} />
                            </td>
                            <td className="px-3 py-1.5 text-[10px] text-[#6E7775] uppercase">
                              {run.executionCountry ?? "—"}
                            </td>
                            <td className="px-3 py-1.5 text-center">
                              {run.status === "failed" ? (
                                <XCircle className="h-3 w-3 text-[#C0392B] mx-auto" />
                              ) : analysis != null ? (
                                <BoolDot value={analysis.brandMentioned} />
                              ) : (
                                <span className="text-[#6E7775]">—</span>
                              )}
                            </td>
                            <td className="px-3 py-1.5 text-center tabular-nums text-[#6E7775] text-[10px]">
                              {analysis?.brandRank != null
                                ? `#${analysis.brandRank}`
                                : "—"}
                            </td>
                            <td className="px-3 py-1.5 text-center">
                              {analysis != null ? (
                                <BoolDot value={analysis.brandRecommended} />
                              ) : (
                                <span className="text-[#6E7775]">—</span>
                              )}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-[10px]">
                              {competitorCount > 0 ? (
                                <span className="text-[#C0392B]">{competitorCount}</span>
                              ) : (
                                <span className="text-[#6E7775]">0</span>
                              )}
                            </td>
                            <td className="px-3 py-1.5">
                              {analysis?.sentiment ? (
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                    SENTIMENT_BADGE[analysis.sentiment] ?? SENTIMENT_BADGE.neutral
                                  }`}
                                >
                                  {SENTIMENT_LABEL[analysis.sentiment] ?? analysis.sentiment}
                                </span>
                              ) : (
                                <span className="text-[10px] text-[#6E7775]">—</span>
                              )}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-[10px] text-[#6E7775] whitespace-nowrap">
                              {run.latencyMs != null
                                ? `${(run.latencyMs / 1000).toFixed(1)}s`
                                : "—"}
                            </td>
                            <td className="px-3 py-1.5">
                              <ChevronRight className="h-3.5 w-3.5 text-[#6E7775]" />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Drawer */}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/20 z-40" />
        <RawAnswerDrawer row={selectedRun} />
      </Dialog.Portal>
    </Dialog.Root>
  );
}
