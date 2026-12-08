"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * false during server rendering and hydration, true afterwards.
 * Use it to render browser-only UI (portals, localStorage-driven bits)
 * without a setState-in-effect "mounted" flag.
 */
export function useIsClient() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
