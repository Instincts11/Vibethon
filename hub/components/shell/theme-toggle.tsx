"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function ThemeToggle() {
  const { toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="ft-theme-toggle"
      aria-label="Toggle light or dark background"
      title="Toggle appearance"
    >
      <Moon className="ft-theme-toggle-icon ft-theme-toggle-moon" aria-hidden />
      <Sun className="ft-theme-toggle-icon ft-theme-toggle-sun" aria-hidden />
    </button>
  );
}
