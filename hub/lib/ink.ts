import type { CSSProperties } from "react";

/**
 * Inline style for text in a data-driven colour (category colours come from the
 * database). Pair with the `ft-ink` class, which mixes the colour toward black in
 * light mode and toward white in dark mode so it always meets WCAG AA contrast.
 * `tint` adds the matching translucent background used by category chips.
 */
export function inkStyle(color: string | null | undefined, tint = false): CSSProperties {
  const ink = color || "#7c3aed";
  return { "--ink": ink, ...(tint ? { background: `${ink}22` } : {}) } as CSSProperties;
}
