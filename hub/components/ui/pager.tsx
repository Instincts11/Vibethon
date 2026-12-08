"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Select } from "@/components/ui/select";
import type { Pagination } from "@/hooks/use-pagination";
import { metaFromServer, pageWindow } from "@/lib/pagination";
import { cn } from "@/lib/cn";

export type PagerState = Omit<Pagination<unknown>, "pageItems">;

/** Adapt a server `pagination` block ({page, page_size, total, pages}) for <Pager>. */
export function serverPager(
  meta: Parameters<typeof metaFromServer>[0],
  shown: number,
  setPage: (page: number) => void,
  setPageSize: (size: number) => void = () => undefined,
): PagerState {
  return { ...metaFromServer(meta, shown), setPage, setPageSize };
}

/**
 * Footer for a paginated list: "Showing 11–20 of 52", prev/next, page numbers
 * and an optional rows-per-page picker. Renders nothing when everything fits
 * on one page and no size picker is offered.
 */
export function Pager({
  pagination,
  label = "items",
  pageSizes,
  compact = false,
  className,
}: {
  /** From usePagination, or built from a server response (see serverPager). */
  pagination: PagerState;
  label?: string;
  /** Offer a rows-per-page picker, e.g. [10, 25, 50]. */
  pageSizes?: number[];
  /** Narrow containers: "‹ 2 / 5 ›" instead of page numbers, shorter summary. */
  compact?: boolean;
  className?: string;
}) {
  const { page, pageCount, total, from, to, pageSize, setPage, setPageSize } = pagination;
  if (total === 0) return null;
  if (pageCount <= 1 && (!pageSizes || total <= Math.min(...pageSizes))) return null;

  const button =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold transition disabled:pointer-events-none disabled:opacity-35";

  return (
    <nav
      className={cn("ft-pager flex flex-wrap items-center justify-between gap-2 px-1 pt-3 text-xs text-slate-500 dark:text-zinc-400", className)}
      aria-label={`${label} pages`}
    >
      <span className="ft-pager-summary" aria-live="polite">
        {compact ? null : "Showing "}<b className="text-slate-700 dark:text-zinc-200">{from}–{to}</b> of <b className="text-slate-700 dark:text-zinc-200">{total}</b> {label}
      </span>
      <div className="ft-pager-controls flex items-center gap-1">
        {pageSizes ? (
          <span className="ft-pager-size mr-1">
            <Select
              aria-label="Rows per page"
              size="sm"
              variant="pill"
              value={String(pageSize)}
              onChange={(value) => setPageSize(Number(value))}
              options={pageSizes.map((size) => ({ value: String(size), label: `${size} / page`, text: `${size} per page` }))}
            />
          </span>
        ) : null}
        <button
          type="button"
          className={cn(button, "text-slate-600 hover:bg-violet-50 dark:text-zinc-300 dark:hover:bg-white/5")}
          onClick={() => setPage(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className={cn("ft-pager-numbers items-center gap-1", compact ? "hidden" : "flex")}>
          {pageWindow(page, pageCount).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setPage(value)}
                aria-current={value === page ? "page" : undefined}
                aria-label={`Page ${value}`}
                className={cn(
                  button,
                  value === page
                    ? "bg-violet-600 text-white"
                    : "text-slate-600 hover:bg-violet-50 dark:text-zinc-300 dark:hover:bg-white/5",
                )}
              >
                {value}
              </button>
            ),
          )}
        </span>
        <span className={cn("ft-pager-compact px-1 font-semibold text-slate-700 dark:text-zinc-200", compact ? "inline" : "hidden")}>
          {page} / {pageCount}
        </span>
        <button
          type="button"
          className={cn(button, "text-slate-600 hover:bg-violet-50 dark:text-zinc-300 dark:hover:bg-white/5")}
          onClick={() => setPage(page + 1)}
          disabled={page >= pageCount}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
