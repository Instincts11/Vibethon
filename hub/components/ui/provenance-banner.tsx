export function ProvenanceBanner({
  provenance,
  limitations,
}: {
  provenance?: string;
  limitations?: string[];
}) {
  if (!provenance && !limitations?.length) return null;
  return (
    <div className="rounded-2xl border border-violet-100 bg-white/70 px-4 py-3 text-sm text-slate-600">
      <span className="mr-2 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-violet-700">
        {provenance ?? "mixed"}
      </span>
      {limitations?.[0]}
    </div>
  );
}
