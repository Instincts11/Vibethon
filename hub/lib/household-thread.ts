/**
 * Predefined answers for the landing page's household thread.
 *
 * The thread answers from a fixed dataset (`data/household-thread.json`), so it
 * works instantly for signed-out visitors with no API call. Its figures are the
 * demo household's real ledger. No browser imports: unit-tested in node.
 */

export type ThreadEntry = { id: string; question: string; keywords: string[]; answer: string };
export type ThreadDataset = { fallback: string; entries: ThreadEntry[] };
export type ThreadReply = { entry: ThreadEntry | null; answer: string; next: ThreadEntry | null };

function normalize(text: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z0-9₹%\s]/g, " ").replace(/\s+/g, " ").trim()} `;
}

/** How many of an entry's keywords appear in the question (whole words or phrases). */
export function score(question: string, entry: ThreadEntry): number {
  const text = normalize(question);
  return entry.keywords.filter((keyword) => text.includes(normalize(keyword))).length;
}

/** The best-matching entry, preferring ones not answered yet on a tie; null if nothing matches. */
export function matchEntry(question: string, entries: ThreadEntry[], answered: ReadonlySet<string> = new Set()): ThreadEntry | null {
  let best: ThreadEntry | null = null;
  let bestRank = 0;
  for (const entry of entries) {
    const hits = score(question, entry);
    if (hits === 0) continue;
    const rank = hits * 2 + (answered.has(entry.id) ? 0 : 1);
    if (rank > bestRank) {
      best = entry;
      bestRank = rank;
    }
  }
  return best;
}

/** The next entry in conversation order that hasn't been answered yet. */
export function nextEntry(entries: ThreadEntry[], answered: ReadonlySet<string>): ThreadEntry | null {
  return entries.find((entry) => !answered.has(entry.id)) ?? null;
}

/**
 * Answer a question from the dataset, then pick the next question to suggest.
 * `answered` is the ids answered before this question.
 */
export function replyTo(question: string, dataset: ThreadDataset, answered: ReadonlySet<string>): ThreadReply {
  const entry = matchEntry(question, dataset.entries, answered);
  const after = new Set(answered);
  if (entry) after.add(entry.id);
  return {
    entry,
    answer: entry ? entry.answer : dataset.fallback,
    next: nextEntry(dataset.entries, after),
  };
}
