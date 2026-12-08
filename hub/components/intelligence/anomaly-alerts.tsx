"use client";

import { Pager } from "@/components/ui/pager";
import { usePagination } from "@/hooks/use-pagination";
import type { OverviewResponse } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/money";

type Alert = OverviewResponse["anomalies"][number];

function shortDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Paged anomaly alerts shared by the overview and Finances.
 * - "card": amber tiles for narrow sidebars (explanation clamped to 2 lines, full text on hover)
 * - "rows": divided list rows for wide tables
 */
export function AnomalyAlerts({
  items,
  pageSize = 3,
  variant = "card",
  compact = false,
  resetKey,
  empty = "No anomalies flagged in this period.",
  className,
}: {
  items: Alert[];
  pageSize?: number;
  variant?: "card" | "rows";
  /** Use the "‹ 1 / 4 ›" pager (narrow columns). */
  compact?: boolean;
  resetKey?: unknown;
  empty?: string;
  className?: string;
}) {
  const page = usePagination(items, pageSize, resetKey);
  if (items.length === 0) {
    return <p className={cn("text-sm text-slate-500 dark:text-zinc-400", variant === "rows" ? "px-5 py-6" : "mt-3", className)}>{empty}</p>;
  }

  return (
    <div className={cn("ft-alerts", className)}>
      <ul className={variant === "card" ? "mt-3 space-y-2.5" : "divide-y divide-violet-50 dark:divide-white/5"}>
        {page.pageItems.map((item) => {
          const when = shortDate(item.transaction_date);
          return (
            <li
              key={item.id}
              className={variant === "card" ? "ft-alert rounded-2xl bg-amber-50/80 p-3 dark:bg-amber-500/10" : "ft-alert px-5 py-3.5"}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 text-sm font-semibold text-slate-800 dark:text-zinc-100">{item.title}</p>
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                  {item.severity}
                </span>
              </div>
              <p
                className={cn("mt-1 text-sm text-slate-500 dark:text-zinc-400", variant === "card" && "line-clamp-2")}
                title={variant === "card" ? item.explanation : undefined}
              >
                {item.explanation}
              </p>
              {item.actual_amount || when ? (
                <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-sm">
                  {item.actual_amount ? (
                    <span className="font-extrabold tabular-nums text-rose-600 dark:text-rose-300">{formatINR(item.actual_amount)}</span>
                  ) : null}
                  {when ? <span className="text-xs text-slate-400 dark:text-zinc-500">{when}</span> : null}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <Pager pagination={page} label="alerts" compact={compact} className={variant === "rows" ? "border-t border-violet-50 px-5 pb-3 dark:border-white/5" : undefined} />
    </div>
  );
}
