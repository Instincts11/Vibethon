/** Personal greetings, shared by the dashboard and the landing hero card. */

/** "Good morning" before noon, "Good afternoon" until 5 pm, then "Good evening". */
export function timeGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** The name to greet: the full name when it fits on the card, else the first name. */
export function greetingName(fullName: string | null | undefined, maxChars = 22): string {
  const name = (fullName ?? "").trim().replace(/\s+/g, " ");
  if (!name) return "";
  return name.length <= maxChars ? name : name.split(" ")[0];
}

/** Up to two initials for an avatar, e.g. "Bhanu Priya" -> "BP". */
export function initials(fullName: string | null | undefined): string {
  const parts = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0];
  return letters.toUpperCase();
}

/** "Good evening, Bhanu Priya!" for a name, or "Good evening!" without one. */
export function greetingLine(hour: number, fullName?: string | null): string {
  const name = greetingName(fullName);
  return name ? `${timeGreeting(hour)}, ${name}!` : `${timeGreeting(hour)}!`;
}
