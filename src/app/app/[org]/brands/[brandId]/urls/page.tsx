"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2, ExternalLink, Link, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface UrlRow {
  url: string | null;
  domain: string | null;
  title: string | null;
  sourceType: string | null;
  appearances: number;
  brandAppearances: number;
  competitorAppearances: number;
}

type SortKey = "appearances" | "brandAppearances" | "competitorAppearances";

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_LABEL: Record<string, string> = {
  own_domain: "Eget domene",
  competitor_domain: "Konkurrent",
  directory: "Katalog",
  marketplace_directory: "Katalog",
  ugc_community: "Fellesskap",
  social_media: "Sosialt",
  news_media: "Nyheter",
  blog_publication: "Blogg",
  documentation: "Dokumentasjon",
  review_site: "Anmeldelse",
  corporate: "Corporate",
  reference_wiki: "Wiki",
  unknown: "Annet",
};

const TYPE_BG: Record<string, string> = {
  own_domain: "#1A7F5A",
  competitor_domain: "#C0392B",
  directory: "#1a4a7f",
  marketplace_directory: "#1a4a7f",
  ugc_community: "#7f4a1a",
  news_media: "#4a1a7f",
  review_site: "#7f7a1a",
  corporate: "#1a7f7a",
  unknown: "#6E7775",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function TypeBadge({ type }: { type: string }) {
  const bg = TYPE_BG[type] ?? TYPE_BG.unknown;
  return (
    <span
      style={{ backgroundColor: bg }}
      className="text-[10px] font-medium px-1.5 py-0.5 rounded text-white whitespace-nowrap"
    >
      {TYPE_LABEL[type] ?? type}
    </span>
  );
}

function DomainBadge({ domain }: { domain: string | null }) {
  return (
    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F5F2EE] text-[#6E7775] whitespace-nowrap">
      {domain ?? "—"}
    </span>
  );
}

function MiniBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-14 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden">
        <div className="h-full bg-[#1E2426] rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular-nums text-[#1E2426] font-semibold">{value}</span>
    </div>
  );
}

function BrandDot({ mentioned }: { mentioned: boolean }) {
  return (
    <span
      className="inline-block w-2 h-2 rounded-full"
      style={{ backgroundColor: mentioned ? "#1A7F5A" : "#C0392B" }}
      title={mentioned ? "Brand nevnt" : "Brand ikke nevnt"}
    />
  );
}

function truncateUrl(url: string, max = 55): string {
  const clean = url.replace(/^https?:\/\//, "");
  return clean.length > max ? clean.slice(0, max) + "…" : clean;
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

function UrlDrawer({
  row,
  open,
  onClose,
}: {
  row: UrlRow | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!row) return null;
  const total = row.appearances;
  const brandPct =
    total > 0 ? Math.round((row.brandAppearances / total) * 100) : 0;
  const compPct =
    total > 0 ? Math.round((row.competitorAppearances / total) * 100) : 0;

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/25 z-40" />
        <Dialog.Content
          className="fixed right-0 top-0 h-full w-[440px] bg-white shadow-xl z-50 flex flex-col overflow-y-auto"
          style={{ fontFamily: "'IBM Plex Mono', monospace" }}
        >
          {/* Header */}
          <div className="flex items-start justify-between px-5 py-4 border-b border-[#D8D3CD]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <TypeBadge type={row.sourceType ?? "unknown"} />
                <DomainBadge domain={row.domain} />
              </div>
              <Dialog.Title className="text-xs font-semibold text-[#1E2426] break-all mt-1">
                {row.url ? truncateUrl(row.url, 70) : "—"}
              </Dialog.Title>
              {row.url && (
                <a
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-[#6E7775] hover:text-[#1E2426] flex items-center gap-0.5 mt-1 transition-colors"
                >
                  <ExternalLink className="h-2.5 w-2.5" />
                  Åpne URL
                </a>
              )}
              {row.title && (
                <p className="text-[10px] text-[#6E7775] mt-1 italic">{row.title}</p>
              )}
            </div>
            <Dialog.Close asChild>
              <button className="ml-3 p-1 rounded hover:bg-[#E8E4DF] transition-colors">
                <X className="h-4 w-4 text-[#6E7775]" />
              </button>
            </Dialog.Close>
          </div>

          {/* Metrics */}
          <div className="px-5 py-4 border-b border-[#D8D3CD]">
            <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-3">
              Metrikker
            </p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Totalt treff", value: total, color: "#1E2426" },
                { label: "Brand-treff", value: row.brandAppearances, color: "#1A7F5A" },
                { label: "Konkurrent-treff", value: row.competitorAppearances, color: "#C0392B" },
                {
                  label: "Brand nevnt",
                  value: row.brandAppearances > 0 ? "Ja" : "Nei",
                  color: row.brandAppearances > 0 ? "#1A7F5A" : "#C0392B",
                },
                {
                  label: "Brand-andel",
                  value: `${brandPct}%`,
                  color: "#1E2426",
                },
                {
                  label: "Konkurrentandel",
                  value: `${compPct}%`,
                  color: "#1E2426",
                },
              ].map((m) => (
                <div key={m.label} className="bg-[#F5F2EE] rounded p-2.5">
                  <p className="text-[9px] text-[#6E7775] uppercase tracking-wide mb-1">
                    {m.label}
                  </p>
                  <p
                    className="text-base font-semibold tabular-nums"
                    style={{ color: m.color }}
                  >
                    {m.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Split bar */}
          <div className="px-5 py-4 border-b border-[#D8D3CD]">
            <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-2">
              Brand vs konkurrent
            </p>
            <div className="flex items-center gap-3">
              <div className="flex h-4 flex-1 rounded overflow-hidden bg-[#D8D3CD]">
                {row.brandAppearances + row.competitorAppearances > 0 ? (
                  <>
                    <div
                      style={{ width: `${brandPct}%` }}
                      className="bg-[#1A7F5A]"
                    />
                    <div
                      style={{ width: `${compPct}%` }}
                      className="bg-[#C0392B]"
                    />
                  </>
                ) : (
                  <div className="w-full bg-[#D8D3CD]" />
                )}
              </div>
              <div className="text-[10px] text-[#6E7775] whitespace-nowrap">
                <span className="text-[#1A7F5A] font-medium">{row.brandAppearances}b</span>{" "}
                /{" "}
                <span className="text-[#C0392B] font-medium">
                  {row.competitorAppearances}k
                </span>
              </div>
            </div>
          </div>

          {/* Full URL */}
          <div className="px-5 py-4">
            <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-2">
              Full URL
            </p>
            <div className="bg-[#F5F2EE] rounded p-3 overflow-x-auto">
              <code className="text-[10px] text-[#1E2426] break-all">
                {row.url ?? "—"}
              </code>
            </div>
            {row.url && (
              <a
                href={row.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 flex items-center gap-1 text-[10px] text-[#6E7775] hover:text-[#1E2426] transition-colors"
              >
                <ExternalLink className="h-2.5 w-2.5" />
                Åpne i ny fane
              </a>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function UrlsPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [rows, setRows] = React.useState<UrlRow[]>([]);
  const [byType, setByType] = React.useState<Record<string, number>>({});
  const [byDomain, setByDomain] = React.useState<Record<string, number>>({});
  const [loading, setLoading] = React.useState(true);
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [domainFilter, setDomainFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [sortKey, setSortKey] = React.useState<SortKey>("appearances");
  const [selectedRow, setSelectedRow] = React.useState<UrlRow | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  React.useEffect(() => {
    fetch(`/api/organizations/${org}/brands/${brandId}/urls`)
      .then((r) => r.json())
      .then((j) => {
        setRows(j.data ?? []);
        setByType(j.byType ?? {});
        setByDomain(j.byDomain ?? {});
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [org, brandId]);

  const maxAppearances = React.useMemo(
    () => Math.max(...rows.map((r) => r.appearances), 1),
    [rows],
  );

  const filtered = React.useMemo(() => {
    return rows
      .filter((r) => typeFilter === "all" || r.sourceType === typeFilter)
      .filter((r) => domainFilter === "all" || r.domain === domainFilter)
      .filter(
        (r) =>
          !search ||
          (r.url ?? "").toLowerCase().includes(search.toLowerCase()) ||
          (r.domain ?? "").toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => b[sortKey] - a[sortKey]);
  }, [rows, typeFilter, domainFilter, search, sortKey]);

  const topTypes = Object.entries(byType).sort((a, b) => b[1] - a[1]);
  const topDomains = Object.entries(byDomain)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const totalAppearances = rows.reduce((s, r) => s + r.appearances, 0);
  const brandUrls = rows.filter((r) => r.brandAppearances > 0).length;
  const competitorOnlyUrls = rows.filter(
    (r) => r.brandAppearances === 0 && r.competitorAppearances > 0,
  ).length;

  function openDrawer(r: UrlRow) {
    setSelectedRow(r);
    setDrawerOpen(true);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Laster URL-data…
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-6 max-w-5xl"
      style={{ fontFamily: "'IBM Plex Mono', monospace" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">URL-nivå</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            {rows.length} unike URLer · {totalAppearances.toLocaleString("no-NO")} totale treff
          </p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">
            Totalt unike URLer
          </p>
          <p className="text-2xl font-semibold text-[#1E2426] mt-1.5 tabular-nums">
            {rows.length}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">
            {Object.keys(byDomain).length} domener
          </p>
        </div>
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Totalt treff</p>
          <p className="text-2xl font-semibold text-[#1E2426] mt-1.5 tabular-nums">
            {totalAppearances.toLocaleString("no-NO")}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">alle AI-svar</p>
        </div>
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#1A7F5A] uppercase tracking-wide">
            URLer med brand-omtale
          </p>
          <p className="text-2xl font-semibold text-[#1A7F5A] mt-1.5 tabular-nums">
            {brandUrls}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">
            {rows.length > 0
              ? `${Math.round((brandUrls / rows.length) * 100)}% av alle`
              : "—"}
          </p>
        </div>
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#C0392B] uppercase tracking-wide">
            Kun konkurrenter
          </p>
          <p className="text-2xl font-semibold text-[#C0392B] mt-1.5 tabular-nums">
            {competitorOnlyUrls}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">gap-muligheter</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <Link className="h-5 w-5 text-[#D8D3CD] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#1E2426]">Ingen URLer sporet ennå</p>
          <p className="text-xs text-[#6E7775] mt-1">
            Kjør prompts for å fange opp hvilke spesifikke sider AI-modeller siterer.
          </p>
        </div>
      ) : (
        <>
          {/* Filter bar */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                placeholder="Søk URL eller domene…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="text-xs border border-[#D8D3CD] rounded px-2.5 py-1.5 focus:outline-none focus:border-[#1E2426] w-52"
                style={{ fontFamily: "'IBM Plex Mono', monospace" }}
              />

              {/* Type filter */}
              <div className="flex gap-1 flex-wrap">
                <button
                  onClick={() => setTypeFilter("all")}
                  className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                    typeFilter === "all"
                      ? "bg-[#1E2426] text-white border-[#1E2426]"
                      : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                  }`}
                >
                  Alle typer
                </button>
                {topTypes.map(([type, count]) => (
                  <button
                    key={type}
                    onClick={() => setTypeFilter(type)}
                    className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                      typeFilter === type
                        ? "bg-[#1E2426] text-white border-[#1E2426]"
                        : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                    }`}
                  >
                    {TYPE_LABEL[type] ?? type} ({count})
                  </button>
                ))}
              </div>
            </div>

            {/* Domain filter */}
            {topDomains.length > 1 && (
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[10px] text-[#6E7775]">Domene:</span>
                <button
                  onClick={() => setDomainFilter("all")}
                  className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
                    domainFilter === "all"
                      ? "bg-[#1E2426] text-white border-[#1E2426]"
                      : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                  }`}
                >
                  Alle
                </button>
                {topDomains.map(([domain]) => (
                  <button
                    key={domain}
                    onClick={() => setDomainFilter(domain)}
                    className={`text-[10px] px-2 py-0.5 rounded border transition-colors ${
                      domainFilter === domain
                        ? "bg-[#1E2426] text-white border-[#1E2426]"
                        : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                    }`}
                  >
                    {domain}
                  </button>
                ))}
              </div>
            )}

            {/* Sort controls */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#6E7775]">Sorter:</span>
              {(
                [
                  ["appearances", "Treff"],
                  ["brandAppearances", "Brand-treff"],
                  ["competitorAppearances", "Konkurrent-treff"],
                ] as [SortKey, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setSortKey(key)}
                  className={`text-[10px] px-2 py-1 rounded border transition-colors ${
                    sortKey === key
                      ? "bg-[#1E2426] text-white border-[#1E2426]"
                      : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Main table */}
          <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#D8D3CD] bg-[#FAFAF9]">
                    {[
                      "URL",
                      "Domene",
                      "Kildetype",
                      "Treff",
                      "Brand nevnt",
                      "Konkurrenter",
                      "Gap-score",
                      "",
                    ].map((h) => (
                      <th
                        key={h}
                        className="text-left px-3 py-2 text-[10px] font-medium text-[#6E7775] whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r, i) => {
                    const gapScore =
                      r.brandAppearances === 0 && r.competitorAppearances > 0
                        ? Math.min(100, Math.round((r.competitorAppearances / maxAppearances) * 100))
                        : null;

                    return (
                      <tr
                        key={i}
                        className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9] cursor-pointer"
                        style={{ height: 32 }}
                        onClick={() => openDrawer(r)}
                      >
                        {/* URL */}
                        <td className="px-3 py-1.5 max-w-[260px]">
                          <div className="flex items-center gap-1">
                            <span className="text-[#1E2426] truncate block text-[11px]">
                              {r.url ? truncateUrl(r.url, 45) : "—"}
                            </span>
                            {r.url && (
                              <a
                                href={r.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="shrink-0 text-[#D8D3CD] hover:text-[#1E2426] transition-colors"
                              >
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        </td>
                        {/* Domain */}
                        <td className="px-3 py-1.5">
                          <DomainBadge domain={r.domain} />
                        </td>
                        {/* Source type */}
                        <td className="px-3 py-1.5">
                          <TypeBadge type={r.sourceType ?? "unknown"} />
                        </td>
                        {/* Appearances */}
                        <td className="px-3 py-1.5">
                          <MiniBar value={r.appearances} max={maxAppearances} />
                        </td>
                        {/* Brand mentioned */}
                        <td className="px-3 py-1.5">
                          <div className="flex items-center gap-1.5">
                            <BrandDot mentioned={r.brandAppearances > 0} />
                            <span
                              className="text-[10px]"
                              style={{
                                color:
                                  r.brandAppearances > 0 ? "#1A7F5A" : "#C0392B",
                              }}
                            >
                              {r.brandAppearances > 0 ? "Ja" : "Nei"}
                            </span>
                          </div>
                        </td>
                        {/* Competitors */}
                        <td className="px-3 py-1.5 tabular-nums text-[#C0392B] font-medium">
                          {r.competitorAppearances > 0 ? r.competitorAppearances : (
                            <span className="text-[#D8D3CD]">—</span>
                          )}
                        </td>
                        {/* Gap score */}
                        <td className="px-3 py-1.5 tabular-nums">
                          {gapScore != null ? (
                            <span
                              className="font-semibold"
                              style={{
                                color: gapScore >= 50 ? "#C0392B" : "#B05E00",
                              }}
                            >
                              {gapScore}
                            </span>
                          ) : (
                            <span className="text-[#D8D3CD]">—</span>
                          )}
                        </td>
                        {/* Action */}
                        <td className="px-3 py-1.5 text-[#D8D3CD]">→</td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-xs text-[#6E7775]"
                      >
                        Ingen URLer matcher gjeldende filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-3 py-2 border-t border-[#F5F2EE] text-[10px] text-[#6E7775] flex items-center gap-4">
              <span>{filtered.length} av {rows.length} URLer</span>
              <span>
                <span className="text-[#1A7F5A] font-medium">Grønn</span> = brand sitert ·{" "}
                <span className="text-[#C0392B] font-medium">Rød</span> = bare konkurrenter
              </span>
            </div>
          </div>
        </>
      )}

      {/* Detail drawer */}
      <UrlDrawer row={selectedRow} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </div>
  );
}
