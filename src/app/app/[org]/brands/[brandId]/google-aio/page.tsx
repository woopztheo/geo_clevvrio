"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  Loader2,
  Globe,
  ExternalLink,
  CheckCircle2,
  Search,
  X,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ScanResult {
  id: string;
  query: string;
  countryCode: string;
  languageCode: string;
  hasAiOverview: boolean;
  aiOverviewText: string | null;
  aiOverviewCitedDomains: { url: string; domain: string; title?: string }[];
  brandInAiOverview: boolean;
  brandOrganicPosition: number | null;
  organicResults: {
    position: number;
    url: string;
    domain: string;
    title: string;
    snippet: string;
  }[];
  competitorAppearances: { domain: string; position: number }[];
  scannedAt: string;
}

interface Stats {
  total: number;
  aioRate: number;
  brandAioRate: number;
  brandOrganicRate: number;
  avgOrganicPosition: number | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const FLAG: Record<string, string> = {
  us: "US",
  no: "NO",
  gb: "GB",
  de: "DE",
  se: "SE",
  dk: "DK",
  fi: "FI",
  nl: "NL",
  fr: "FR",
  au: "AU",
  ca: "CA",
  sg: "SG",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function CountryBadge({ code }: { code: string }) {
  return (
    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#1E2426] text-white">
      {(FLAG[code] ?? code).toUpperCase()}
    </span>
  );
}

function YesNo({ value }: { value: boolean }) {
  return value ? (
    <CheckCircle2 className="h-3.5 w-3.5 text-[#1A7F5A]" />
  ) : (
    <span className="text-[#D8D3CD] text-xs">—</span>
  );
}

// ─── Scan Detail Drawer ───────────────────────────────────────────────────────

function ScanDrawer({
  scan,
  open,
  onClose,
}: {
  scan: ScanResult | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!scan) return null;

  const citedDomains = Array.isArray(scan.aiOverviewCitedDomains)
    ? scan.aiOverviewCitedDomains
    : [];
  const organicResults = Array.isArray(scan.organicResults) ? scan.organicResults : [];
  const competitorAppearances = Array.isArray(scan.competitorAppearances)
    ? scan.competitorAppearances
    : [];

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/25 z-40" />
        <Dialog.Content
          className="fixed right-0 top-0 h-full w-[480px] bg-white shadow-xl z-50 flex flex-col overflow-y-auto"
          style={{ fontFamily: "'IBM Plex Mono', monospace" }}
        >
          {/* Header */}
          <div className="flex items-start justify-between px-5 py-4 border-b border-[#D8D3CD]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <CountryBadge code={scan.countryCode} />
                {scan.hasAiOverview && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D4EDDA] text-[#1A7F5A] font-medium">
                    AIO tilstede
                  </span>
                )}
                {scan.brandInAiOverview && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D4EDDA] text-[#1A7F5A] font-medium">
                    Brand i AIO
                  </span>
                )}
              </div>
              <Dialog.Title className="text-sm font-semibold text-[#1E2426]">
                {scan.query}
              </Dialog.Title>
              <p className="text-[10px] text-[#6E7775] mt-1">
                Skannet{" "}
                {scan.scannedAt
                  ? new Date(scan.scannedAt).toLocaleString("no-NO")
                  : "—"}
              </p>
            </div>
            <Dialog.Close asChild>
              <button className="ml-3 p-1 rounded hover:bg-[#E8E4DF] transition-colors">
                <X className="h-4 w-4 text-[#6E7775]" />
              </button>
            </Dialog.Close>
          </div>

          {/* KPI row */}
          <div className="px-5 py-4 border-b border-[#D8D3CD]">
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  label: "AI Overview",
                  value: scan.hasAiOverview ? "Ja" : "Nei",
                  color: scan.hasAiOverview ? "#1A7F5A" : "#C0392B",
                },
                {
                  label: "Brand i AIO",
                  value: scan.brandInAiOverview ? "Ja" : "Nei",
                  color: scan.brandInAiOverview ? "#1A7F5A" : "#C0392B",
                },
                {
                  label: "Organisk rang",
                  value: scan.brandOrganicPosition
                    ? `#${scan.brandOrganicPosition}`
                    : "—",
                  color:
                    scan.brandOrganicPosition && scan.brandOrganicPosition <= 3
                      ? "#1A7F5A"
                      : "#1E2426",
                },
                {
                  label: "Siterte domener",
                  value: citedDomains.length,
                  color: "#1E2426",
                },
                {
                  label: "Konkurrenter",
                  value: competitorAppearances.length,
                  color:
                    competitorAppearances.length > 0 ? "#C0392B" : "#6E7775",
                },
                {
                  label: "Organiske treff",
                  value: organicResults.length,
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

          {/* AIO text */}
          {scan.hasAiOverview && scan.aiOverviewText && (
            <div className="px-5 py-4 border-b border-[#D8D3CD]">
              <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-2">
                AI Overview-tekst
              </p>
              <div className="bg-[#F5F2EE] rounded p-3 max-h-40 overflow-y-auto">
                <p className="text-[11px] text-[#1E2426] leading-relaxed whitespace-pre-wrap">
                  {scan.aiOverviewText}
                </p>
              </div>
            </div>
          )}

          {/* Cited domains */}
          {citedDomains.length > 0 && (
            <div className="px-5 py-4 border-b border-[#D8D3CD]">
              <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-2">
                Siterte domener i AIO ({citedDomains.length})
              </p>
              <div className="flex flex-col gap-1">
                {citedDomains.slice(0, 10).map((d, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 py-1 border-b border-[#F5F2EE] last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#1E2426] truncate">
                        {d.domain}
                      </p>
                      {d.title && (
                        <p className="text-[10px] text-[#6E7775] truncate">{d.title}</p>
                      )}
                    </div>
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-[#D8D3CD] hover:text-[#1E2426] transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Organic results */}
          {organicResults.length > 0 && (
            <div className="px-5 py-4 border-b border-[#D8D3CD]">
              <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-2">
                Organiske resultater (topp {Math.min(5, organicResults.length)})
              </p>
              <div className="flex flex-col gap-2">
                {organicResults.slice(0, 5).map((r, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <span className="text-[10px] font-semibold text-[#6E7775] tabular-nums w-4 shrink-0 mt-0.5">
                      #{r.position}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#1E2426] truncate">
                        {r.title || r.domain}
                      </p>
                      <p className="text-[10px] text-[#6E7775] truncate">{r.domain}</p>
                    </div>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 ml-auto text-[#D8D3CD] hover:text-[#1E2426] transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Competitor appearances */}
          {competitorAppearances.length > 0 && (
            <div className="px-5 py-4">
              <p className="text-[10px] font-semibold text-[#6E7775] uppercase tracking-widest mb-2">
                Konkurrenter i resultater
              </p>
              <div className="flex flex-col gap-1">
                {competitorAppearances.map((c, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-xs text-[#C0392B] font-medium">{c.domain}</span>
                    <span className="text-[10px] text-[#6E7775]">rang #{c.position}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function GoogleAIOPage() {
  const params = useParams();
  const org = params.org as string;
  const brandId = params.brandId as string;

  const [scans, setScans] = React.useState<ScanResult[]>([]);
  const [stats, setStats] = React.useState<Stats | null>(null);
  const [byCountry, setByCountry] = React.useState<
    Record<string, { scans: number; aioRate: number; brandAioRate: number }>
  >({});
  const [topDomains, setTopDomains] = React.useState<
    { domain: string; count: number }[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [countryFilter, setCountryFilter] = React.useState("all");
  const [aioFilter, setAioFilter] = React.useState<"all" | "aio" | "no_aio">("all");
  const [selectedScan, setSelectedScan] = React.useState<ScanResult | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [scanToast, setScanToast] = React.useState(false);

  async function fetchData() {
    const res = await fetch(`/api/organizations/${org}/brands/${brandId}/google-aio`);
    const j = await res.json();
    setScans(j.data ?? []);
    setStats(j.stats ?? null);
    setByCountry(j.byCountry ?? {});
    setTopDomains(j.topDomains ?? []);
    setLoading(false);
  }

  React.useEffect(() => {
    fetchData();
  }, [org, brandId]);

  function handleScanClick() {
    setScanToast(true);
    setTimeout(() => setScanToast(false), 3500);
  }

  function openDrawer(scan: ScanResult) {
    setSelectedScan(scan);
    setDrawerOpen(true);
  }

  const presentCountries = React.useMemo(
    () => Array.from(new Set(scans.map((s) => s.countryCode))).sort(),
    [scans],
  );

  const filtered = React.useMemo(() => {
    return scans
      .filter((s) => countryFilter === "all" || s.countryCode === countryFilter)
      .filter((s) => {
        if (aioFilter === "aio") return s.hasAiOverview;
        if (aioFilter === "no_aio") return !s.hasAiOverview;
        return true;
      })
      .filter(
        (s) =>
          !search || s.query.toLowerCase().includes(search.toLowerCase()),
      );
  }, [scans, countryFilter, aioFilter, search]);

  const maxDomainCount = Math.max(...topDomains.map((d) => d.count), 1);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#6E7775] py-8">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Laster Google AIO-data…
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-6 max-w-5xl"
      style={{ fontFamily: "'IBM Plex Mono', monospace" }}
    >
      {/* Toast */}
      {scanToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#1E2426] text-white text-xs px-4 py-3 rounded shadow-lg flex items-center gap-2">
          <Globe className="h-3.5 w-3.5 text-[#6E7775]" />
          Skanning ikke konfigurert — gå til Innstillinger for å koble til Brightdata.
          <button onClick={() => setScanToast(false)}>
            <X className="h-3.5 w-3.5 text-[#6E7775] hover:text-white ml-2" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#1E2426]">Google AI Overview</h1>
          <p className="text-xs text-[#6E7775] mt-0.5">
            Spor synlighet i Google organiske resultater og AI-genererte sammendrag · Brightdata
          </p>
        </div>
        <button
          onClick={handleScanClick}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded border border-[#1E2426] text-[#1E2426] hover:bg-[#1E2426] hover:text-white transition-colors"
        >
          <Search className="h-3.5 w-3.5" />
          Kjør ny skanning
        </button>
      </div>

      {/* KPI cards */}
      {stats && stats.total > 0 && (
        <div className="grid grid-cols-5 gap-3">
          {[
            {
              label: "AIO Presence Rate",
              value: pct(stats.aioRate),
              sub: `${stats.total} skanninger`,
              color: "#1E2426",
            },
            {
              label: "Brand i AIO",
              value: pct(stats.brandAioRate),
              sub: "når AIO tilstede",
              color: stats.brandAioRate >= 0.3 ? "#1A7F5A" : "#C0392B",
            },
            {
              label: "Brand organisk",
              value: pct(stats.brandOrganicRate),
              sub: "topp 10 resultater",
              color: stats.brandOrganicRate >= 0.3 ? "#1A7F5A" : "#C0392B",
            },
            {
              label: "Avg. organisk rang",
              value: stats.avgOrganicPosition
                ? `#${stats.avgOrganicPosition.toFixed(1)}`
                : "—",
              sub: "når brand vises",
              color: "#1E2426",
            },
            {
              label: "Totalt skanninger",
              value: stats.total,
              sub: "alle markeder",
              color: "#1E2426",
            },
          ].map((s) => (
            <div key={s.label} className="bg-white border border-[#D8D3CD] rounded p-4">
              <p className="text-[10px] text-[#6E7775] uppercase tracking-wide leading-tight">
                {s.label}
              </p>
              <p
                className="text-2xl font-semibold mt-1.5 tabular-nums"
                style={{ color: s.color }}
              >
                {s.value}
              </p>
              <p className="text-[10px] text-[#6E7775] mt-1">{s.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* By country */}
      {Object.keys(byCountry).length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D8D3CD]">
            <p className="text-xs font-semibold text-[#1E2426]">AIO per marked</p>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#D8D3CD]">
                {["Land", "Skanninger", "AIO presence", "Brand i AIO", "Organisk tilstedeværelse"].map(
                  (h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-2 text-[10px] text-[#6E7775] font-medium"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {Object.entries(byCountry)
                .sort((a, b) => b[1].scans - a[1].scans)
                .map(([country, data]) => (
                  <tr
                    key={country}
                    className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9]"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <CountryBadge code={country} />
                        <span className="text-[#6E7775] text-[10px]">
                          {country.toUpperCase()}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#6E7775]">
                      {data.scans}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      <span
                        className={data.aioRate >= 0.5 ? "text-[#1A7F5A] font-semibold" : "text-[#6E7775]"}
                      >
                        {pct(data.aioRate)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      <span
                        className={
                          data.brandAioRate > 0
                            ? "text-[#1A7F5A] font-semibold"
                            : "text-[#C0392B]"
                        }
                      >
                        {pct(data.brandAioRate)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[#6E7775]">—</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Top cited domains chart */}
      {topDomains.length > 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded p-4">
          <p className="text-xs font-semibold text-[#1E2426] mb-4">
            Mest siterte domener i AI Overview
          </p>
          <div className="flex flex-col gap-1.5">
            {topDomains.map((d) => {
              const pctVal = Math.round((d.count / maxDomainCount) * 100);
              return (
                <div key={d.domain} className="flex items-center gap-3">
                  <span className="text-xs text-[#1E2426] w-40 truncate shrink-0">
                    {d.domain}
                  </span>
                  <div className="flex-1 h-1.5 bg-[#F5F2EE] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1E2426]"
                      style={{ width: `${pctVal}%` }}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-[#6E7775] w-12 text-right shrink-0">
                    {d.count}×
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {scans.length === 0 && (
        <div className="bg-white border border-[#D8D3CD] rounded p-10 text-center">
          <Globe className="h-8 w-8 text-[#D8D3CD] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#1E2426]">Ingen skanninger ennå</p>
          <p className="text-xs text-[#6E7775] mt-1 mb-4">
            Klikk "Kjør ny skanning" for å sjekke Google-synlighet for alle aktive prompts.
          </p>
          <p className="text-[10px] text-[#6E7775]">
            Powered by Brightdata SERP API · sporer organiske rangeringer og AI Overview-tilstedeværelse
          </p>
        </div>
      )}

      {/* Main scans table */}
      {scans.length > 0 && (
        <>
          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              placeholder="Søk søkefrase…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="text-xs border border-[#D8D3CD] rounded px-2.5 py-1.5 focus:outline-none focus:border-[#1E2426] w-48"
              style={{ fontFamily: "'IBM Plex Mono', monospace" }}
            />

            {/* Country filter */}
            <div className="flex gap-1 flex-wrap">
              <button
                onClick={() => setCountryFilter("all")}
                className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                  countryFilter === "all"
                    ? "bg-[#1E2426] text-white border-[#1E2426]"
                    : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                }`}
              >
                Alle land
              </button>
              {presentCountries.map((code) => (
                <button
                  key={code}
                  onClick={() => setCountryFilter(code)}
                  className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                    countryFilter === code
                      ? "bg-[#1E2426] text-white border-[#1E2426]"
                      : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            {/* AIO filter */}
            <div className="flex gap-1">
              {(
                [
                  ["all", "Alle"],
                  ["aio", "Med AIO"],
                  ["no_aio", "Uten AIO"],
                ] as ["all" | "aio" | "no_aio", string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setAioFilter(key)}
                  className={`text-xs px-2.5 py-1 rounded border transition-colors ${
                    aioFilter === key
                      ? "bg-[#1E2426] text-white border-[#1E2426]"
                      : "border-[#D8D3CD] text-[#6E7775] hover:border-[#1E2426]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#D8D3CD] rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#D8D3CD] bg-[#FAFAF9]">
                    {[
                      "Søkefrase",
                      "Land",
                      "AIO tilstede",
                      "Brand i AIO",
                      "Brand organisk rang",
                      "Konkurrenter i AIO",
                      "Siterte domener",
                      "Skannet",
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
                  {filtered.slice(0, 50).map((s) => {
                    const citedDomains = Array.isArray(s.aiOverviewCitedDomains)
                      ? s.aiOverviewCitedDomains
                      : [];
                    const competitors = Array.isArray(s.competitorAppearances)
                      ? s.competitorAppearances
                      : [];

                    return (
                      <tr
                        key={s.id}
                        className="border-b border-[#F5F2EE] last:border-0 hover:bg-[#FAFAF9] cursor-pointer"
                        style={{ height: 32 }}
                        onClick={() => openDrawer(s)}
                      >
                        {/* Query */}
                        <td className="px-3 py-1.5 max-w-[220px]">
                          <span className="text-[#1E2426] truncate block">{s.query}</span>
                        </td>
                        {/* Country */}
                        <td className="px-3 py-1.5">
                          <CountryBadge code={s.countryCode} />
                        </td>
                        {/* AIO present */}
                        <td className="px-3 py-1.5">
                          <YesNo value={s.hasAiOverview} />
                        </td>
                        {/* Brand in AIO */}
                        <td className="px-3 py-1.5">
                          {s.hasAiOverview ? (
                            <YesNo value={s.brandInAiOverview} />
                          ) : (
                            <span className="text-[#D8D3CD] text-xs">—</span>
                          )}
                        </td>
                        {/* Brand organic rank */}
                        <td className="px-3 py-1.5 tabular-nums">
                          {s.brandOrganicPosition ? (
                            <span
                              className="font-semibold"
                              style={{
                                color:
                                  s.brandOrganicPosition <= 3 ? "#1A7F5A" : "#6E7775",
                              }}
                            >
                              #{s.brandOrganicPosition}
                            </span>
                          ) : (
                            <span className="text-[#D8D3CD]">—</span>
                          )}
                        </td>
                        {/* Competitor count */}
                        <td className="px-3 py-1.5 tabular-nums">
                          {competitors.length > 0 ? (
                            <span className="text-[#C0392B] font-medium">
                              {competitors.length}
                            </span>
                          ) : (
                            <span className="text-[#D8D3CD]">—</span>
                          )}
                        </td>
                        {/* Cited domains count */}
                        <td className="px-3 py-1.5 tabular-nums text-[#6E7775]">
                          {citedDomains.length > 0 ? citedDomains.length : (
                            <span className="text-[#D8D3CD]">—</span>
                          )}
                        </td>
                        {/* Scanned at */}
                        <td className="px-3 py-1.5 text-[#6E7775] whitespace-nowrap">
                          {s.scannedAt
                            ? new Date(s.scannedAt).toLocaleDateString("no-NO")
                            : "—"}
                        </td>
                        {/* Action */}
                        <td className="px-3 py-1.5 text-[#D8D3CD]">→</td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-4 py-8 text-center text-xs text-[#6E7775]"
                      >
                        Ingen skanninger matcher gjeldende filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-3 py-2 border-t border-[#F5F2EE] text-[10px] text-[#6E7775]">
              {filtered.length} av {scans.length} skanninger · Klikk rad for detaljer
            </div>
          </div>
        </>
      )}

      {/* Scan detail drawer */}
      <ScanDrawer
        scan={selectedScan}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
