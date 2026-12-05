"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function ThemeToggle() {
  const { toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="grid h-9 w-9 place-items-center rounded-full bg-violet-50 text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-100 dark:bg-white/5 dark:text-zinc-200 dark:ring-white/10 dark:hover:bg-white/10"
      aria-label="Toggle light or dark background"
      title="Toggle appearance"
    >
      <span className="dark:hidden" aria-hidden>
        <Moon className="h-4 w-4" />
      </span>
      <span className="hidden dark:inline" aria-hidden>
        <Sun className="h-4 w-4" />
      </span>
    </button>
  );
}
