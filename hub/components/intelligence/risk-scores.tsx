"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Gauge } from "lucide-react";
import { useState } from "react";
import { Pager } from "@/components/ui/pager";
import { usePagination } from "@/hooks/use-pagination";
import { api, type RiskBand, type RiskItem } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";

const BAND_TONE: Record<RiskBand, string> = {
  high: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30",
  medium: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  low: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
};

const BAR_TONE: Record<RiskBand, string> = { high: "bg-rose-500", medium: "bg-amber-400", low: "bg-emerald-400" };

/** Explainable per-transaction risk scores with the signals behind each one. */
export function RiskScores() {
  const [band, setBand] = useState<RiskBand | undefined>("medium");
  const risk = useQuery({ queryKey: ["risk", band], queryFn: () => api.riskTransactions(100, band) });
  const riskPage = usePagination(risk.data?.items ?? [], 8, band);
  const summary = risk.data?.summary;

  return (
    <section className="ft-card ft-risk p-5" aria-labelledby="ft-risk-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="ft-risk-title" className="flex items-center gap-2 font-bold">
            <Gauge className="h-4 w-4 text-violet-600 dark:text-violet-400" aria-hidden />
            Transaction risk scores
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-zinc-400">
            Each score adds up named signals — amount vs. your history, repeat or duplicate charges, new merchants. Expand a row to see exactly why.
          </p>
        </div>
        <div role="tablist" aria-label="Minimum risk band" className="ft-risk-filter inline-flex gap-1 rounded-full bg-violet-50 p-1 dark:bg-white/5">
          {([
            ["high", "High"],
            ["medium", "Medium+"],
            [undefined, "All"],
          ] as const).map(([value, label]) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={band === value}
              onClick={() => setBand(value)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition",
                band === value
                  ? "bg-white text-violet-700 shadow-sm dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-slate-500 hover:text-violet-700 dark:text-zinc-400",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {summary ? (
        <div className="ft-risk-summary mt-4 grid grid-cols-3 gap-2">
          {(["high", "medium", "low"] as const).map((key) => (
            <div key={key} className={cn("rounded-xl px-3 py-2 ring-1", BAND_TONE[key])}>
              <p className="text-[11px] font-semibold capitalize">{key}</p>
              <p className="text-lg font-extrabold tabular-nums">{summary[key]}</p>
            </div>
          ))}
        </div>
      ) : null}

      {risk.isLoading ? (
        <p className="mt-4 text-sm text-slate-500">Scoring…</p>
      ) : risk.isError ? (
        <p className="mt-4 text-sm text-rose-600">{(risk.error as Error).message}</p>
      ) : (risk.data?.items.length ?? 0) === 0 ? (
        <p className="mt-4 rounded-xl bg-violet-50/60 px-3 py-4 text-center text-sm text-slate-500 dark:bg-white/[0.03] dark:text-zinc-400">
          No transactions in this band.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {riskPage.pageItems.map((item) => (
            <RiskRow key={item.transaction_id} item={item} />
          ))}
        </ul>
      )}
      <Pager pagination={riskPage} label="transactions" />
      <p className="mt-3 text-[11px] text-slate-500 dark:text-zinc-500">
        Bands: low &lt; 30 ≤ medium &lt; 60 ≤ high. A high score means unusual — not confirmed fraud.
      </p>
    </section>
  );
}

function RiskRow({ item }: { item: RiskItem }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-xl bg-violet-50/60 dark:bg-white/[0.03]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="ft-risk-row flex w-full items-center gap-3 p-3 text-left"
      >
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-extrabold tabular-nums ring-1", BAND_TONE[item.risk_band])}>
          {item.risk_score}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate font-semibold text-slate-800 dark:text-zinc-100">{item.description}</span>
            <span className="shrink-0 font-bold tabular-nums text-slate-800 dark:text-zinc-100">{formatINR(item.amount)}</span>
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white dark:bg-white/10">
            <span className={cn("block h-full rounded-full", BAR_TONE[item.risk_band])} style={{ width: `${Math.max(item.risk_score, 4)}%` }} />
          </span>
          <span className="mt-1 block text-[11px] text-slate-500 dark:text-zinc-400">
            {item.date} · {item.signals.length ? `${item.signals.length} signal${item.signals.length > 1 ? "s" : ""}` : "no signals"}
          </span>
        </span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-violet-500 transition", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <ul className="space-y-1 px-3 pb-3 text-xs text-slate-600 dark:text-zinc-300">
          {item.signals.length ? (
            item.signals.map((signal) => (
              <li key={signal.signal} className="flex gap-2">
                <span className="shrink-0 rounded-md bg-white px-1.5 font-bold tabular-nums text-violet-700 ring-1 ring-violet-100 dark:bg-[#111113] dark:text-violet-300 dark:ring-white/10">
                  +{signal.points}
                </span>
                <span>{signal.reason}</span>
              </li>
            ))
          ) : (
            <li>No elevated risk signals.</li>
          )}
          <li className="pt-1 text-[11px] text-slate-400 dark:text-zinc-500">{item.disclaimer}</li>
        </ul>
      ) : null}
    </li>
  );
}
