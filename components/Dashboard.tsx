"use client";

import { briefToMarkdown } from "@/lib/export-brief";
import type {
  BriefPayload,
  Confidence,
  DailyBrief,
  EvidenceMix,
  Quote,
} from "@/lib/types";
import { FormEvent, useCallback, useEffect, useState } from "react";

const EMPTY_MIX: EvidenceMix = {
  official: 0,
  dissent: 0,
  osint: 0,
  compiler: 0,
  markets: 0,
};

export function Dashboard() {
  const [data, setData] = useState<BriefPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [aoiOpen, setAoiOpen] = useState(false);

  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        refresh ? "/api/brief?refresh=1" : "/api/brief",
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error("Collection failed");
      setData((await res.json()) as BriefPayload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Collection failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  return (
    <div className="flex min-h-full flex-col">
      <Header
        data={data}
        loading={loading}
        onRefresh={() => void load(true)}
        onToggleAoi={() => setAoiOpen((v) => !v)}
      />
      {aoiOpen && data && (
        <AoiBar
          data={data}
          onChange={(next) => setData({ ...data, aoi: next })}
          onRefresh={() => void load(true)}
        />
      )}
      {error && (
        <div className="border-b border-[var(--line)] bg-[var(--panel)] px-5 py-3 text-sm text-[var(--warn)]">
          {error}. Check network access to public RSS feeds, then refresh.
        </div>
      )}
      <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <section className="min-h-0 overflow-y-auto border-r border-[var(--line)] p-5 lg:p-6">
          <PaneLabel
            kicker="Current brief"
            title={data ? formatDay(data.current.dateKey) : "Collecting"}
          />
          {loading && !data ? (
            <LoadingNote />
          ) : data ? (
            <CurrentBrief brief={data.current} />
          ) : null}
        </section>
        <aside className="min-h-0 overflow-y-auto bg-[var(--panel)] p-5 lg:p-6">
          <PaneLabel
            kicker="D-1 rollup"
            title={
              data?.previous
                ? formatDay(data.previous.dateKey)
                : "No prior day yet"
            }
          />
          {data?.previous ? (
            <PriorBrief brief={data.previous} />
          ) : (
            <p className="mt-4 max-w-md text-sm leading-6 text-[var(--muted)]">
              Yesterday&apos;s distilled briefs land here after the 06:00 UTC
              collection, or the next calendar day&apos;s refresh.
            </p>
          )}
        </aside>
      </main>
    </div>
  );
}

function Header({
  data,
  loading,
  onRefresh,
  onToggleAoi,
}: {
  data: BriefPayload | null;
  loading: boolean;
  onRefresh: () => void;
  onToggleAoi: () => void;
}) {
  return (
    <header className="border-b border-[var(--line)] bg-[var(--panel)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-[var(--accent)] uppercase">
            Unclassified // Open source
          </p>
          <h1 className="text-lg font-semibold tracking-tight">
            Geo Intel Briefs
          </h1>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAoi}
            className="border border-[var(--line)] px-3 py-1.5 text-xs tracking-wide uppercase hover:border-[var(--accent)]"
          >
            Areas of interest
          </button>
          {data && (
            <>
              <button
                type="button"
                onClick={() => downloadMarkdown(data.current)}
                className="border border-[var(--line)] px-3 py-1.5 text-xs tracking-wide uppercase hover:border-[var(--accent)]"
              >
                Export markdown
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="border border-[var(--line)] px-3 py-1.5 text-xs tracking-wide uppercase hover:border-[var(--accent)]"
              >
                Print / PDF
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="border border-[var(--accent)] bg-[var(--accent)] px-3 py-1.5 text-xs font-medium tracking-wide text-[#1a1408] uppercase disabled:opacity-50"
          >
            {loading ? "Collecting + analyst…" : "Refresh collection"}
          </button>
        </div>
      </div>
      <Ticker quotes={data?.current.quotes ?? []} />
      {data && (
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-[var(--line)] px-5 py-2 font-mono text-[11px] text-[var(--muted)]">
          <span>
            Updated {new Date(data.current.generatedAt).toUTCString()}
          </span>
          <span>{data.current.itemTotal} items</span>
          <span>
            {data.current.sourceHealth.filter((s) => s.ok).length}/
            {data.current.sourceHealth.length} sources live
          </span>
          <span
            className={
              data.current.analyst?.used
                ? "text-[var(--signal)]"
                : "text-[var(--accent)]"
            }
          >
            {data.current.analyst?.note ?? "Extractive draft"}
          </span>
          {data.schedule && (
            <span>
              Next auto-collect{" "}
              {data.schedule.nextRun
                ? new Date(data.schedule.nextRun).toUTCString()
                : data.schedule.cron}{" "}
              ({data.schedule.timezone})
            </span>
          )}
        </div>
      )}
    </header>
  );
}

function Ticker({ quotes }: { quotes: Quote[] }) {
  if (!quotes.length) return null;
  return (
    <div className="flex gap-0 overflow-x-auto border-t border-[var(--line)]">
      {quotes.map((q) => (
        <div
          key={q.symbol}
          className="min-w-[150px] border-r border-[var(--line)] px-4 py-2"
        >
          <div className="font-mono text-[10px] tracking-wider text-[var(--muted)] uppercase">
            {q.name}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-sm tabular-nums">
              {q.price == null ? "—" : q.price.toFixed(2)}
            </span>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                (q.changePct ?? 0) < 0
                  ? "text-[var(--warn)]"
                  : "text-[var(--signal)]"
              }`}
            >
              {q.changePct == null
                ? ""
                : `${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}% d/d`}
            </span>
          </div>
          <div className="font-mono text-[10px] text-[var(--muted)]">
            {[q.asOf, q.source].filter(Boolean).join(" · ")}
          </div>
        </div>
      ))}
    </div>
  );
}

function AoiBar({
  data,
  onChange,
  onRefresh,
}: {
  data: BriefPayload;
  onChange: (aoi: BriefPayload["aoi"]) => void;
  onRefresh: () => void;
}) {
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const res = await fetch("/api/aoi", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        keywords: fd.get("keywords"),
      }),
    });
    if (!res.ok) return;
    onChange(await res.json());
    form.reset();
    onRefresh();
  }

  async function remove(id: string) {
    const res = await fetch(`/api/aoi?id=${id}`, { method: "DELETE" });
    if (!res.ok) return;
    onChange(await res.json());
    onRefresh();
  }

  return (
    <div className="no-print border-b border-[var(--line)] bg-[var(--panel-2)] px-5 py-3">
      <p className="mb-2 font-mono text-[11px] tracking-[0.14em] text-[var(--muted)] uppercase">
        Watchlist — keyword match against the live collection
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        {data.aoi.map((area) => (
          <span
            key={area.id}
            className="inline-flex items-center gap-2 border border-[var(--line)] px-2 py-1 text-xs"
          >
            {area.name}
            <button
              type="button"
              className="text-[var(--muted)] hover:text-[var(--warn)]"
              onClick={() => void remove(area.id)}
              aria-label={`Remove ${area.name}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <form onSubmit={(e) => void onSubmit(e)} className="flex flex-wrap gap-2">
        <input
          name="name"
          required
          placeholder="Area name (e.g. Arctic shipping)"
          className="min-w-[200px] flex-1 border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
        />
        <input
          name="keywords"
          required
          placeholder="Keywords, comma-separated"
          className="min-w-[240px] flex-[1.4] border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          className="border border-[var(--line)] px-3 py-1.5 text-xs tracking-wide uppercase hover:border-[var(--accent)]"
        >
          Add area
        </button>
      </form>
    </div>
  );
}

function CurrentBrief({ brief }: { brief: DailyBrief }) {
  return (
    <div className="mt-4 space-y-8">
      <div>
        <h2 className="text-[22px] leading-snug font-semibold tracking-tight">
          {brief.worldLine}
        </h2>
        {brief.analyst?.used && (
          <p className="mt-2 font-mono text-[11px] tracking-wide text-[var(--signal)] uppercase">
            Analyst rewrite
          </p>
        )}
        <p className="mt-3 border-l-2 border-[var(--accent)] pl-3 text-sm leading-6 text-[var(--ink)]">
          {brief.oilLine}
        </p>
      </div>

      {brief.aoi.some((a) => a.itemCount > 0) && (
        <div>
          <h3 className="font-mono text-[11px] tracking-[0.16em] text-[var(--accent)] uppercase">
            Special areas of interest
          </h3>
          <div className="mt-3 grid gap-3">
            {brief.aoi
              .filter((a) => a.itemCount > 0)
              .map((area) => (
                <article
                  key={area.id}
                  className="border border-[var(--line)] bg-[var(--panel)] p-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h4 className="font-medium">{area.name}</h4>
                    <div className="flex items-center gap-2">
                      <ConfidenceBadge level={area.confidence ?? "thin"} />
                      <span className="font-mono text-[11px] text-[var(--muted)]">
                        {area.itemCount} hits
                      </span>
                    </div>
                  </div>
                  <EvidenceLine mix={area.evidence ?? EMPTY_MIX} />
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    {area.assessment}
                  </p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {area.bullets.map((b) => (
                      <li key={b} className="text-[var(--ink)]">
                        {b}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
          </div>
        </div>
      )}

      <div className="space-y-6">
        {brief.regions.map((region) => (
          <article key={region.region}>
            <div className="mb-2 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--line)] pb-2">
              <h3 className="text-base font-semibold">{region.label}</h3>
              <div className="flex items-center gap-2">
                <ConfidenceBadge level={region.confidence ?? "medium"} />
                <span className="font-mono text-[11px] text-[var(--muted)]">
                  {region.itemCount} · {region.sources.slice(0, 3).join(" · ")}
                </span>
              </div>
            </div>
            <EvidenceLine mix={region.evidence ?? EMPTY_MIX} />
            <p className="mt-2 text-sm leading-6">{region.assessment}</p>
            <ul className="mt-2 space-y-1.5 text-sm text-[var(--muted)]">
              {region.bullets.slice(0, 4).map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            {(region.statements.length > 0 || region.dissent.length > 0) && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {region.statements.length > 0 && (
                  <div>
                    <p className="font-mono text-[10px] tracking-wider text-[var(--signal)] uppercase">
                      Leader / institution
                    </p>
                    <ul className="mt-1 space-y-1 text-[13px]">
                      {region.statements.map((s) => (
                        <li key={s.text}>
                          <a
                            href={s.link}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-[var(--accent)]"
                          >
                            {s.text}
                          </a>
                          <span className="text-[var(--muted)]">
                            {" "}
                            · {s.source}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {region.dissent.length > 0 && (
                  <div>
                    <p className="font-mono text-[10px] tracking-wider text-[var(--warn)] uppercase">
                      Dissent / pushback
                    </p>
                    <ul className="mt-1 space-y-1 text-[13px]">
                      {region.dissent.map((s) => (
                        <li key={s.text}>
                          <a
                            href={s.link}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-[var(--accent)]"
                          >
                            {s.text}
                          </a>
                          <span className="text-[var(--muted)]">
                            {" "}
                            · {s.source}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

function PriorBrief({ brief }: { brief: DailyBrief }) {
  return (
    <div className="mt-4 space-y-5">
      <p className="text-sm leading-6">{brief.worldLine}</p>
      <p className="text-sm text-[var(--muted)]">{brief.oilLine}</p>
      {brief.aoi
        .filter((a) => a.itemCount > 0)
        .map((area) => (
          <p key={area.id} className="text-sm leading-6">
            <span className="text-[var(--accent)]">{area.name}.</span>{" "}
            {area.assessment}
          </p>
        ))}
      <div className="space-y-4">
        {brief.regions.map((region) => (
          <div key={region.region}>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">{region.label}</h3>
              <ConfidenceBadge level={region.confidence ?? "medium"} />
            </div>
            <p className="mt-1 text-[13px] leading-6 text-[var(--muted)]">
              {region.assessment}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ConfidenceBadge({ level }: { level: Confidence }) {
  const color =
    level === "high"
      ? "text-[var(--signal)] border-[var(--signal)]"
      : level === "thin" || level === "low"
        ? "text-[var(--warn)] border-[var(--warn)]"
        : "text-[var(--muted)] border-[var(--line)]";
  return (
    <span
      className={`font-mono border px-1.5 py-0.5 text-[10px] tracking-wider uppercase ${color}`}
    >
      {level}
    </span>
  );
}

function EvidenceLine({ mix }: { mix: EvidenceMix }) {
  return (
    <p className="mt-1 font-mono text-[10px] tracking-wide text-[var(--muted)] uppercase">
      Official {mix.official} · dissent {mix.dissent} · OSINT {mix.osint} ·
      compilers {mix.compiler} · markets {mix.markets}
    </p>
  );
}

function PaneLabel({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div>
      <p className="font-mono text-[11px] tracking-[0.18em] text-[var(--muted)] uppercase">
        {kicker}
      </p>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
    </div>
  );
}

function LoadingNote() {
  return (
    <p className="mt-6 max-w-md text-sm leading-6 text-[var(--muted)]">
      Loading the latest archived brief, or collecting live sources and running
      the analyst if none exists yet.
    </p>
  );
}

function formatDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function downloadMarkdown(brief: DailyBrief) {
  const blob = new Blob([briefToMarkdown(brief)], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `geo-intel-brief-${brief.dateKey}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
