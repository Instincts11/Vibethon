export function HealthRing({ score, label }: { score: number; label: string }) {
  const offset = 100 - score;
  return (
    <div className="grid place-items-center">
      <svg viewBox="0 0 120 120" className="h-36 w-36">
        <circle cx="60" cy="60" r="48" fill="none" stroke="#ede9fe" strokeWidth="12" />
        <circle
          cx="60"
          cy="60"
          r="48"
          fill="none"
          stroke="#22c55e"
          strokeWidth="12"
          strokeDasharray="301"
          strokeDashoffset={301 * (offset / 100)}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="56" textAnchor="middle" className="fill-slate-900" fontSize="28" fontWeight="800">
          {score}
        </text>
        <text x="60" y="76" textAnchor="middle" className="fill-emerald-600" fontSize="11" fontWeight="700">
          {label}
        </text>
      </svg>
    </div>
  );
}
