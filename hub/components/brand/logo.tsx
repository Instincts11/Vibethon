import { cn } from "@/lib/cn";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <div className={cn("ft-logo flex items-center gap-2", className)}>
      <span className="ft-logo-mark" aria-hidden>
        <svg viewBox="0 0 24 24" className="ft-logo-glyph" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19V7l8-4 8 4v12l-8 4-8-4z" />
          <path d="M12 11v8" />
        </svg>
      </span>
      <span className={cn("ft-logo-wordmark text-lg font-extrabold tracking-tight", light ? "text-white" : "text-slate-900 dark:text-zinc-50")}>
        FinTwin <span className={light ? "text-violet-200" : "text-violet-600 dark:text-violet-400"}>AI</span>
      </span>
    </div>
  );
}
