"use client";

import { useState } from "react";

export type Pagination<T> = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  /** 1-based index of the first and last row shown ("Showing 11–20 of 52"). */
  from: number;
  to: number;
  pageItems: T[];
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
};

/**
 * Client-side pagination for a list already in memory.
 * `resetKey` (e.g. the search text or filter) jumps back to page 1 when it changes;
 * a page beyond the end (after a list shrinks) is clamped instead of showing nothing.
 */
export function usePagination<T>(items: readonly T[], initialPageSize = 10, resetKey?: unknown): Pagination<T> {
  const [page, setPageState] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const [lastKey, setLastKey] = useState(resetKey);

  // Adjust-state-during-render (React docs) rather than an effect: no stale frame.
  if (!Object.is(lastKey, resetKey)) {
    setLastKey(resetKey);
    setPageState(1);
  }

  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);

  return {
    page: current,
    pageCount,
    pageSize,
    total,
    from: total === 0 ? 0 : start + 1,
    to: start + pageItems.length,
    pageItems,
    setPage: (next) => setPageState(Math.min(Math.max(1, next), pageCount)),
    setPageSize: (size) => {
      setPageSizeState(size);
      setPageState(1);
    },
  };
}
