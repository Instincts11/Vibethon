/** The chat's built-in feature tour is answered locally, not by the finance engine. */
export const TOUR_QUESTION = "How do I test the new features?";

/** Questions that open the feature tour ("test new features", "what's new", …). */
export function isTourQuestion(text: string): boolean {
  const value = text.toLowerCase();
  return (
    /\b(test|try|check|demo)\b.*\b(new )?features?\b/.test(value) ||
    /\bwhat'?s new\b/.test(value) ||
    /\bnew features?\b/.test(value)
  );
}
