"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useOverview(period = "auto") {
  return useQuery({
    queryKey: ["overview", period],
    queryFn: () => api.overview(period),
  });
}

export function useSeedIfEmpty() {
  return useQuery({
    queryKey: ["seed"],
    queryFn: () => api.seed(),
    staleTime: Infinity,
  });
}
