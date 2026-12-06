export function Sparkline({
  values,
  color,
  wide = false,
}: {
  values: number[];
  color: string;
  wide?: boolean;
}) {
  const series = values.filter((value) => Number.isFinite(value));
  if (series.length < 2) return null;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const width = wide ? 140 : 88;
  const height = wide ? 40 : 28;
  const points = series
    .map((value, index) => {
      const x = (index / (series.length - 1)) * width;
      const y = height - ((value - min) / span) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={wide ? "h-10 w-36" : "h-7 w-20"} aria-hidden>
      <polyline fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  );
}
