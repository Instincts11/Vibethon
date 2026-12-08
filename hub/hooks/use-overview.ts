"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useOverview(
  period = "auto",
  range?: { start: string; end: string } | null,
  options?: { enabled?: boolean },
) {
  const custom = Boolean(range?.start && range?.end);
  return useQuery({
    queryKey: ["overview", custom ? "custom" : period, custom ? range?.start : null, custom ? range?.end : null],
    queryFn: () => api.overview(custom ? "custom" : period, custom && range ? range : undefined),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useSeedIfEmpty() {
  return useQuery({
    queryKey: ["seed"],
    queryFn: () => api.seed(),
    staleTime: Infinity,
  });
}
