import { cn } from "@/lib/cn";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19V7l8-4 8 4v12l-8 4-8-4z" />
          <path d="M12 11v8" />
        </svg>
      </span>
      <span className={cn("text-lg font-extrabold tracking-tight", light ? "text-white" : "text-slate-900")}>
        FinTwin <span className="text-violet-600">AI</span>
      </span>
    </div>
  );
}
