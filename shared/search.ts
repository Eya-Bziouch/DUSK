/** Lower case without accents, so "resume" finds "Résumé". */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** True when every word of the query appears in the text. */
export function matches(text: string, query: string): boolean {
  const target = fold(text);
  return fold(query).split(/\s+/).every((word) => target.includes(word));
}
