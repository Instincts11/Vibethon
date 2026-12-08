"use client";

import { useState } from "react";
import { paginate, type PageSlice } from "@/lib/pagination";

export type Pagination<T> = PageSlice<T> & {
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

  const slice = paginate(items, page, pageSize);
  return {
    ...slice,
    setPage: (next) => setPageState(Math.min(Math.max(1, next), slice.pageCount)),
    setPageSize: (size) => {
      setPageSizeState(size);
      setPageState(1);
    },
  };
}
