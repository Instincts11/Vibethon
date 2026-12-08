"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Pager, serverPager } from "@/components/ui/pager";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";

const RISK_TONE: Record<string, string> = {
  High: "text-rose-600 dark:text-rose-400",
  Moderate: "text-amber-600 dark:text-amber-400",
  Low: "text-emerald-600 dark:text-emerald-400",
};

function when(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Every saved What-If run, newest first, paged on the server. */
export function SavedRuns() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const history = useQuery({
    queryKey: ["scenario-history", page, pageSize],
    queryFn: () => api.scenarioHistory(page, pageSize),
    placeholderData: keepPreviousData, // keep the old page on screen while the next loads
  });
  const items = history.data?.items ?? [];

  return (
    <section className="ft-card ft-saved-runs p-5" aria-labelledby="ft-saved-runs-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="ft-saved-runs-title" className="font-bold">
          Saved runs
        </h2>
        {history.isFetching ? <Loader2 className="h-4 w-4 animate-spin text-violet-500" aria-label="Loading" /> : null}
      </div>
      <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Every What-If Lab run is stored on your twin. Comparisons are not saved.</p>

      {history.isError ? <p className="mt-3 text-sm text-rose-600">{(history.error as Error).message}</p> : null}
      {history.isSuccess && items.length === 0 ? (
        <p className="mt-4 rounded-xl bg-violet-50/60 px-3 py-4 text-center text-sm text-slate-500 dark:bg-white/[0.03] dark:text-zinc-400">
          No saved runs yet. Run a scenario in the What-If Lab.
        </p>
      ) : null}

      {items.length ? (
        <ul className={cn("mt-4 space-y-2 transition-opacity", history.isPlaceholderData && "opacity-60")}>
          {items.map((item) => (
            <li key={item.id} className="ft-saved-run grid gap-2 rounded-2xl bg-violet-50/60 p-3 text-sm dark:bg-white/[0.03] sm:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))] sm:items-center">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-zinc-100">{item.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">{when(item.created_at)}</p>
              </div>
              {item.result ? (
                <>
                  <p>
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400">Lowest balance</span>
                    <b className="tabular-nums">{formatINR(item.result.lowest_balance)}</b>
                  </p>
                  <p>
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400">Runway after</span>
                    <b className="tabular-nums">{item.result.runway_after ?? "—"} mo</b>
                  </p>
                  <p>
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400">Risk</span>
                    <b className={RISK_TONE[item.result.risk_level]}>{item.result.risk_level}</b>
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-500 sm:col-span-3">No result stored.</p>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      <Pager
        pagination={serverPager(history.data?.pagination, items.length, setPage, (size) => {
          setPageSize(size);
          setPage(1);
        })}
        label="runs"
        pageSizes={[5, 10, 20]}
      />
    </section>
  );
}
