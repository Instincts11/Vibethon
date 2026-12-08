"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

/**
 * Opens a workspace tab named by `?tab=` (e.g. links from the chat's feature tour).
 * Re-runs when the query changes, so a link works even while already on the page.
 * Wrapped in Suspense: useSearchParams must not block prerendering.
 */
export function TabFromUrl<T extends string>({ tabs, onTab }: { tabs: readonly T[]; onTab: (tab: T) => void }) {
  return (
    <Suspense fallback={null}>
      <Reader tabs={tabs} onTab={onTab} />
    </Suspense>
  );
}

function Reader<T extends string>({ tabs, onTab }: { tabs: readonly T[]; onTab: (tab: T) => void }) {
  const wanted = useSearchParams().get("tab");
  useEffect(() => {
    const match = tabs.find((tab) => tab === wanted);
    if (match) onTab(match);
  }, [wanted, tabs, onTab]);
  return null;
}
