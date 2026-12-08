export function ProvenanceBanner({
  provenance,
  limitations,
}: {
  provenance?: string;
  limitations?: string[];
}) {
  if (!provenance && !limitations?.length) return null;
  return (
    <div className="ft-provenance rounded-2xl border border-violet-100 bg-white/70 px-4 py-3 text-sm text-slate-600 dark:border-white/10 dark:bg-[#08090a]/80 dark:text-zinc-300">
      <span className="ft-provenance-tag mr-2 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
        {provenance ?? "mixed"}
      </span>
      {limitations?.[0]}
    </div>
  );
}
