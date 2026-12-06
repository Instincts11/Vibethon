function indianGroup(whole: string) {
  if (whole.length <= 3) return whole;
  const lastThree = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${rest},${lastThree}`;
}

export function formatINR(value: string | number | null | undefined, digits = 0) {
  if (value === null || value === undefined || value === "") return "—";
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  const negative = amount < 0;
  const [whole, fraction] = Math.abs(amount).toFixed(digits).split(".");
  const grouped = indianGroup(whole);
  const frac = digits > 0 ? `.${fraction}` : "";
  return `${negative ? "-" : ""}₹${grouped}${frac}`;
}

export function formatCompactINR(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  const abs = Math.abs(amount);
  if (abs >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(2)}Cr`;
  if (abs >= 100_000) return `₹${(amount / 100_000).toFixed(2)}L`;
  return formatINR(amount);
}

export function signedINR(value: string | number | null | undefined) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "—";
  const formatted = formatINR(Math.abs(amount));
  if (amount > 0) return `+${formatted}`;
  if (amount < 0) return `-${formatted}`;
  return formatted;
}

/** Positive → mint green, negative → soft rose (matches Linked accounts). */
export function moneyToneClass(value: string | number | null | undefined) {
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) return "text-slate-500 dark:text-zinc-400";
  if (amount < 0) return "text-rose-600 dark:text-rose-300";
  if (amount > 0) return "text-emerald-600 dark:text-emerald-300";
  return "text-slate-700 dark:text-zinc-200";
}
