import { cn } from "@/lib/cn";

/** The app icon (same artwork as app/icon.svg, the browser tab icon). */
export function BrandIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("ft-brand-icon block h-8 w-8 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="ft-brand-bars" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c4b5fd" />
          <stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="62" rx="15" fill="#0b0b10" stroke="#4c1d95" strokeWidth="2" />
      <rect x="15" y="38" width="9" height="12" rx="2" fill="url(#ft-brand-bars)" />
      <rect x="28" y="28" width="9" height="22" rx="2" fill="url(#ft-brand-bars)" />
      <rect x="41" y="16" width="9" height="34" rx="2" fill="url(#ft-brand-bars)" />
      <path fill="#ddd6fe" d="M21 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <div className={cn("ft-logo flex items-center gap-2", className)}>
      <BrandIcon />
      <span className={cn("ft-logo-wordmark text-lg font-extrabold tracking-tight", light ? "text-white" : "text-slate-900 dark:text-zinc-50")}>
        FinTwin <span className={light ? "text-violet-200" : "text-violet-600 dark:text-violet-400"}>AI</span>
      </span>
    </div>
  );
}
