"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

function useIsMobile(maxWidth = 680) {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${maxWidth}px)`);
    const sync = () => setMobile(mq.matches || document.documentElement.hasAttribute("data-mobile"));
    sync();
    mq.addEventListener("change", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mobile"] });
    return () => {
      mq.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, [maxWidth]);
  return mobile;
}

export function WorkspaceTabs({
  tabs,
  value,
  onChange,
  mobileLabels,
  selectWhenMobile = false,
}: {
  tabs: readonly (string | { label: string; icon?: LucideIcon; mobileLabel?: string })[];
  value: string;
  onChange: (tab: string) => void;
  /** Map of full label → short mobile label */
  mobileLabels?: Record<string, string>;
  /** Use a native select on mobile when there are many tabs */
  selectWhenMobile?: boolean;
}) {
  const mobile = useIsMobile();
  const normalized = tabs.map((tab) => {
    if (typeof tab === "string") {
      return { label: tab, mobileLabel: mobileLabels?.[tab], icon: undefined as LucideIcon | undefined };
    }
    return {
      label: tab.label,
      mobileLabel: tab.mobileLabel ?? mobileLabels?.[tab.label],
      icon: tab.icon,
    };
  });

  if (mobile && (selectWhenMobile || normalized.length > 6)) {
    return (
      <label className="ft-workspace-tabs-select block w-full">
        <span className="sr-only">Workspace section</span>
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full appearance-none rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-violet-100 outline-none dark:bg-[#111113] dark:text-zinc-100 dark:ring-white/10"
        >
          {normalized.map((tab) => (
            <option key={tab.label} value={tab.label}>
              {tab.mobileLabel ?? tab.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div className="ft-workspace-tabs flex gap-1 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-violet-100 dark:bg-[#111113] dark:ring-white/10">
      {normalized.map((tab) => {
        const Icon = tab.icon;
        const active = value === tab.label;
        const shown = mobile ? (tab.mobileLabel ?? tab.label) : tab.label;
        return (
          <button
            key={tab.label}
            type="button"
            onClick={() => onChange(tab.label)}
            className={cn(
              "inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-semibold transition",
              active ? "bg-violet-600 text-white shadow-sm" : "text-slate-500 hover:bg-violet-50 hover:text-violet-700 dark:text-zinc-400 dark:hover:bg-white/5",
            )}
          >
            {Icon ? <Icon className="h-4 w-4" /> : null}
            {shown}
          </button>
        );
      })}
    </div>
  );
}
