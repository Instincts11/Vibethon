"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function WorkspaceTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly (string | { label: string; icon?: LucideIcon })[];
  value: string;
  onChange: (tab: string) => void;
}) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl bg-white dark:bg-[#111113] p-1.5 shadow-sm ring-1 ring-violet-100 dark:ring-white/10">
      {tabs.map((tab) => {
        const label = typeof tab === "string" ? tab : tab.label;
        const Icon = typeof tab === "string" ? undefined : tab.icon;
        const active = value === label;
        return (
          <button
            key={label}
            type="button"
            onClick={() => onChange(label)}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold transition",
              active ? "bg-violet-600 text-white shadow-sm" : "text-slate-500 hover:bg-violet-50 hover:text-violet-700",
            )}
          >
            {Icon ? <Icon className="h-4 w-4" /> : null}
            {label}
          </button>
        );
      })}
    </div>
  );
}
