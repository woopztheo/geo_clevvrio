"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Loader2, ExternalLink, Globe, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SourceEntity {
  id: string;
  domain: string;
  sourceType: string;
  appearanceCount: number;
  brandAppearanceCount: number;
  competitorAppearanceCount: number;
  isOwnDomain: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  promptCount: number;
  recentAppearances: number;
  brandRatio: number;
  competitorRatio: number;
}

type SortKey =
  | "appearanceCount"
  | "brandAppearanceCount"
  | "competitorAppearanceCount"
  | "promptCount"
  | "recentAppearances";

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_LABEL: Record<string, string> = {
  own_domain: "Eget domene",
  competitor_domain: "Konkurrent",
  directory: "Katalog",
  ugc_community: "Fellesskap",
  news_media: "Nyheter",
  review_site: "Anmeldelse",
  corporate: "Corporate",
  unknown: "Annet",
  marketplace_directory: "Katalog",
  social_media: "Sosialt",
  blog_publication: "Blogg",
  documentation: "Dokumentasjon",
  reference_wiki: "Wiki",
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

const TYPE_FILTER_LABELS: [string, string][] = [
  ["own_domain", "Eget domene"],
  ["competitor_domain", "Konkurrent"],
  ["directory", "Katalog"],
  ["marketplace_directory", "Katalog"],
  ["ugc_community", "Fellesskap"],
  ["news_media", "Nyheter"],
  ["review_site", "Anmeldelse"],
  ["corporate", "Corporate"],
  ["unknown", "Annet"],
];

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

function SplitBar({ brand, competitor }: { brand: number; competitor: number }) {
  const total = brand + competitor || 1;
  const brandPct = (brand / total) * 100;
  const compPct = 100 - brandPct;
  return (
    <div className="flex h-3 w-24 rounded overflow-hidden bg-[#D8D3CD]">
      <div style={{ width: `${brandPct}%` }} className="bg-[#1A7F5A]" />
      <div style={{ width: `${compPct}%` }} className="bg-[#C0392B]" />
    </div>
  );
}

function MiniBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden">
        <div className="h-full bg-[#1E2426] rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <span className="tabular-nums text-[#1E2426] font-semibold">{value}</span>
    </div>
  );
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

function SourceDrawer({
  source,
  open,
  onClose,
}: {
  source: SourceEntity | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!source) return null;
  const bkRatio =
    source.brandAppearanceCount + source.competitorAppearanceCount > 0
      ? Math.round(
          (source.brandAppearanceCount /
            (source.brandAppearanceCount + source.competitorAppearanceCount)) *
            100,
        )
      : null;

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/25 z-40" />
        <Dialog.Content
          className="fixed right-0 top-0 h-full w-[420px] bg-white shadow-xl z-50 flex flex-col"
          style={{ fontFamily: "'IBM Plex Mono', monospace" }}
        >
          {/* Header */}
          <div className="flex items-start justify-between px-5 py-4 border-b border-[#D8D3CD]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <TypeBadge type={source.sourceType} />
                {source.isOwnDomain && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-[#D4EDDA] text-[#1A7F5A] rounded font-medium">
                    ditt domene
                  </span>
                )}
              </div>
              <Dialog.Title className="text-sm font-semibold text-[#1E2426] break-all">
                {source.domain}
              </Dialog.Title>
              <a
                href={`https://${source.domain}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-[#6E7775] hover:text-[#1E2426] flex items-center gap-0.5 mt-0.5 transition-colors"
              >
                <ExternalLink className="h-2.5 w-2.5" />
                Besøk domene
              </a>
            </div>
            <Dialog.Close asChild>
              <button className="ml-3 p-1 rounded hover:bg-[#E8E4DF] transition-colors">
                <X className="h-4 w-4 text-[#6E7775]" />
              </button>
            </Dialog.Close>
          </div>

          {/* Metrics grid */}
          <div className="px-5 py-4 border-b border-[#D8D3CD]">
            <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-3">
              Metrikker
            </p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Totalt treff", value: source.appearanceCount, color: "#1E2426" },
                {
                  label: "Brand-treff",
                  value: source.brandAppearanceCount,
                  color: "#1A7F5A",
                },
                {
                  label: "Konkurrent",
                  value: source.competitorAppearanceCount,
                  color: "#C0392B",
                },
                { label: "Prompts", value: source.promptCount, color: "#1E2426" },
                { label: "Siste 30d", value: source.recentAppearances, color: "#1E2426" },
                {
                  label: "B/K-ratio",
                  value: bkRatio != null ? `${bkRatio}% brand` : "—",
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
                {source.brandAppearanceCount + source.competitorAppearanceCount > 0 ? (
                  <>
                    <div
                      style={{
                        width: `${
                          (source.brandAppearanceCount /
                            (source.brandAppearanceCount +
                              source.competitorAppearanceCount)) *
                          100
                        }%`,
                      }}
                      className="bg-[#1A7F5A]"
                    />
                    <div
                      style={{
                        width: `${
                          (source.competitorAppearanceCount /
                            (source.brandAppearanceCount +
                              source.competitorAppearanceCount)) *
                          100
                        }%`,
                      }}
                      className="bg-[#C0392B]"
                    />
                  </>
                ) : (
                  <div className="w-full bg-[#D8D3CD]" />
                )}
              </div>
              <div className="text-[10px] text-[#6E7775] whitespace-nowrap">
                <span className="text-[#1A7F5A] font-medium">
                  {source.brandAppearanceCount}b
                </span>{" "}
                /{" "}
                <span className="text-[#C0392B] font-medium">
                  {source.competitorAppearanceCount}k
                </span>
              </div>
            </div>
          </div>

          {/* Dates */}
          <div className="px-5 py-4 border-b border-[#D8D3CD]">
            <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-2">
              Tidsperiode
            </p>
            <div className="flex gap-6 text-xs">
              <div>
                <p className="text-[10px] text-[#6E7775]">Første sett</p>
                <p className="text-[#1E2426] font-medium">
                  {source.firstSeenAt
                    ? new Date(source.firstSeenAt).toLocaleDateString("no-NO")
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-[#6E7775]">Sist sett</p>
                <p className="text-[#1E2426] font-medium">
                  {source.lastSeenAt
                    ? new Date(source.lastSeenAt).toLocaleDateString("no-NO")
                    : "—"}
                </p>
              </div>
            </div>
          </div>

          {/* Footer note */}
          <div className="px-5 py-4 mt-auto">
            <p className="text-[10px] text-[#6E7775]">
              Klikk på URL-siden for å se hvilke spesifikke sider fra dette domenet som er sitert.
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function SourcesPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [sources, setSources] = React.useState<SourceEntity[]>([]);
  const [byType, setByType] = React.useState<Record<string, number>>({});
  const [loading, setLoading] = React.useState(true);
  const [days, setDays] = React.useState(30);
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [sortKey, setSortKey] = React.useState<SortKey>("appearanceCount");
  const [selectedSource, setSelectedSource] = React.useState<SourceEntity | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  React.useEffect(() => {
    setLoading(true);
    fetch(`/api/organizations/${org}/brands/${brandId}/sources?days=${days}`)
      .then((r) => r.json())
      .then((j) => {
        setSources(j.data ?? []);
        setByType(j.byType ?? {});
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [org, brandId, days]);

  const maxAppearances = React.useMemo(
    () => Math.max(...sources.map((s) => s.appearanceCount), 1),
    [sources],
  );

  const filtered = React.useMemo(() => {
    return sources
      .filter((s) => typeFilter === "all" || s.sourceType === typeFilter)
      .filter(
        (s) =>
          !search ||
          s.domain.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => (b[sortKey] as number) - (a[sortKey] as number));
  }, [sources, typeFilter, search, sortKey]);

  const types = Object.entries(byType).sort((a, b) => b[1] - a[1]);
  const totalAppearances = sources.reduce((s, e) => s + e.appearanceCount, 0);
  const totalBrand = sources.reduce((s, e) => s + e.brandAppearanceCount, 0);
  const totalComp = sources.reduce((s, e) => s + e.competitorAppearanceCount, 0);

  // Unique type keys actually present
  const presentTypeKeys = Array.from(new Set(sources.map((s) => s.sourceType)));
  const filterOptions = TYPE_FILTER_LABELS.filter(([k]) => presentTypeKeys.includes(k));

  function openDrawer(s: SourceEntity) {
    setSelectedSource(s);
    setDrawerOpen(true);
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Laster kildedomener…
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
          <h1 className="text-lg font-semibold text-[#1E2426]">Kildedomener</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            {sources.length} domener · {totalAppearances.toLocaleString("no-NO")} totale treff
          </p>
        </div>
        <div className="flex border border-[#D8D3CD] rounded overflow-hidden text-[10px]">
          {[30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-2.5 py-1.5 transition-colors ${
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

      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">
            Totalt antall domener
          </p>
          <p className="text-2xl font-semibold text-[#1E2426] mt-1.5 tabular-nums">
            {sources.length}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">{types.length} kildetyper</p>
        </div>
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#6E7775] uppercase tracking-wide">Totalt treff</p>
          <p className="text-2xl font-semibold text-[#1E2426] mt-1.5 tabular-nums">
            {totalAppearances.toLocaleString("no-NO")}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">alle AI-svar</p>
        </div>
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#1A7F5A] uppercase tracking-wide">Brand-treff</p>
          <p className="text-2xl font-semibold text-[#1A7F5A] mt-1.5 tabular-nums">
            {totalBrand.toLocaleString("no-NO")}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">
            {totalAppearances > 0
              ? `${Math.round((totalBrand / totalAppearances) * 100)}% av totalt`
              : "—"}
          </p>
        </div>
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-[10px] text-[#C0392B] uppercase tracking-wide">Konkurrent-treff</p>
          <p className="text-2xl font-semibold text-[#C0392B] mt-1.5 tabular-nums">
            {totalComp.toLocaleString("no-NO")}
          </p>
          <p className="text-[10px] text-[#6E7775] mt-1">
            {totalAppearances > 0
              ? `${Math.round((totalComp / totalAppearances) * 100)}% av totalt`
              : "—"}
          </p>
        </div>
      </div>

      {/* Source type distribution chart */}
      {types.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-xs font-semibold text-[#1E2426] mb-3">
            Fordeling per kildetype
          </p>
          {/* Stacked horizontal bar */}
          <div className="flex h-5 w-full rounded overflow-hidden mb-3">
            {types.map(([type, count]) => {
              const pct = sources.length > 0 ? (count / sources.length) * 100 : 0;
              const bg = TYPE_BG[type] ?? TYPE_BG.unknown;
              return (
                <div
                  key={type}
                  style={{ width: `${pct}%`, backgroundColor: bg }}
                  title={`${TYPE_LABEL[type] ?? type}: ${count}`}
                  className="transition-all"
                />
              );
            })}
          </div>
          {/* Legend */}
          <div className="flex flex-wrap gap-3">
            {types.map(([type, count]) => {
              const pct = sources.length > 0 ? Math.round((count / sources.length) * 100) : 0;
              return (
                <div key={type} className="flex items-center gap-1.5">
                  <div
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: TYPE_BG[type] ?? TYPE_BG.unknown }}
                  />
                  <span className="text-[10px] text-[#6E7775]">
                    {TYPE_LABEL[type] ?? type}
                  </span>
                  <span className="text-[10px] font-medium text-[#1E2426] tabular-nums">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Søk domenenavn…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="text-xs border border-[#D8D3CD] rounded px-2.5 py-1.5 focus:outline-none focus:border-[#1E2426] w-52"
            style={{ fontFamily: "'IBM Plex Mono', monospace" }}
          />
          <div className="flex gap-1 flex-wrap">
            <button
              onClick={() => setTypeFilter("all")}
              className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                typeFilter === "all"
                  ? "bg-[#1E2426] text-white border-[#1E2426]"
                  : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
              }`}
            >
              Alle ({sources.length})
            </button>
            {filterOptions.map(([key, label]) => {
              const count = byType[key] ?? 0;
              return (
                <button
                  key={key}
                  onClick={() => setTypeFilter(key)}
                  className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                    typeFilter === key
                      ? "bg-[#1E2426] text-white border-[#1E2426]"
                      : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                  }`}
                >
                  {label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Sort controls */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[#6E7775]">Sorter:</span>
          {(
            [
              ["appearanceCount", "Treff"],
              ["brandAppearanceCount", "Brand-treff"],
              ["competitorAppearanceCount", "Konkurrent-treff"],
              ["promptCount", "Prompts"],
              ["recentAppearances", "Siste aktivitet"],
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
      {filtered.length === 0 ? (
        <div className="border border-dashed border-[#D8D3CD] rounded p-12 text-center">
          <Globe className="h-6 w-6 text-[#D8D3CD] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#1E2426]">
            {sources.length === 0
              ? "Ingen kildedomener ennå"
              : "Ingen domener matcher filteret"}
          </p>
          <p className="text-xs text-[#6E7775] mt-1">
            {sources.length === 0
              ? "Kjør prompts for å se hvilke domener AI-systemer siterer."
              : "Juster søk eller filter for å se resultater."}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#D8D3CD] bg-[#FAFAF9]">
                  {[
                    "Domene",
                    "Kildetype",
                    "Treff",
                    "Brand-treff",
                    "Konkurrent-treff",
                    "B/K-ratio",
                    "Prompts",
                    "Sist sett",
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
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9] cursor-pointer"
                    style={{ height: 32 }}
                    onClick={() => openDrawer(s)}
                  >
                    <td className="px-3 py-1.5 font-medium text-[#1E2426]">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`https://${s.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {s.domain}
                        </a>
                        {s.isOwnDomain && (
                          <span className="text-[9px] px-1 py-0.5 bg-[#D4EDDA] text-[#1A7F5A] rounded">
                            ditt
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-1.5">
                      <TypeBadge type={s.sourceType} />
                    </td>
                    <td className="px-3 py-1.5">
                      <MiniBar value={s.appearanceCount} max={maxAppearances} />
                    </td>
                    <td className="px-3 py-1.5 tabular-nums text-[#1A7F5A] font-medium">
                      {s.brandAppearanceCount}
                    </td>
                    <td className="px-3 py-1.5 tabular-nums text-[#C0392B] font-medium">
                      {s.competitorAppearanceCount}
                    </td>
                    <td className="px-3 py-1.5">
                      <SplitBar
                        brand={s.brandAppearanceCount}
                        competitor={s.competitorAppearanceCount}
                      />
                    </td>
                    <td className="px-3 py-1.5 tabular-nums text-[#6E7775]">
                      {s.promptCount}
                    </td>
                    <td className="px-3 py-1.5 text-[#6E7775] whitespace-nowrap">
                      {s.lastSeenAt
                        ? new Date(s.lastSeenAt).toLocaleDateString("no-NO")
                        : "—"}
                    </td>
                    <td className="px-3 py-1.5 text-[#6E7775]">
                      <span className="text-[#D8D3CD] group-hover:text-[#1E2426]">→</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-3 py-2 border-t border-[#F5F2EE] text-[10px] text-[#6E7775]">
            {filtered.length} av {sources.length} domener · Klikk rad for detaljer
          </div>
        </div>
      )}

      {/* Detail drawer */}
      <SourceDrawer
        source={selectedSource}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
