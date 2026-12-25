/** A proposed fact stands only if its quote is on the page. */

/** Spacing, case and curly punctuation differ between a page and a copy of it without changing what it says. */
export const plain = (s: string) => s.replace(/[®™℠]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();

export function checkQuotes<T extends { quote: string }>(facts: T[], pageText: string): { kept: T[]; dropped: number } {
  const page = plain(pageText);
  const kept = facts.filter((f) => plain(f.quote).length >= 8 && page.includes(plain(f.quote)));
  return { kept, dropped: facts.length - kept.length };
}
