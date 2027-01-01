// Small wording helpers without any data behind them, so that a light page can use them without loading the
// ~900 KB NHTSA file that ./model-pages.ts needs.

export const count = (n: number) => n.toLocaleString('en-US');
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** ["a", "b", "c"] → "a, b, and c". */
export const listText = (items: readonly string[]) =>
  items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;

/** "Electrical system" → "the electrical system" (part names of scripts/nhtsa-parts.mjs). */
export const thePart = (part: string) => `the ${part.charAt(0).toLowerCase()}${part.slice(1)}`;

/** "The parts recalled most often are the powertrain (13 recalls), the electrical system (10), and the lights (9)." */
export function partsText(parts: readonly { part: string; recalls: number }[], total: number): string {
  if (!parts.length) return '';
  const [first] = parts;
  if (first.recalls === total) return `${total === 2 ? 'Both' : `All ${total}`} recalls concern ${thePart(first.part)}.`;
  if (parts.length === 1) return `The part recalled most often is ${thePart(first.part)} (${first.recalls} of the ${total} recalls).`;
  const named = parts.every((p) => p.recalls === first.recalls)
    ? `${listText(parts.map((p) => thePart(p.part)))} (${first.recalls} recalls each)`
    : listText(parts.map((p, i) => `${thePart(p.part)} (${p.recalls}${i === 0 ? ' recalls' : ''})`));
  return `The parts recalled most often are ${named}.`;
}

/** 33.1 → "33%". A share that only rounds to all or nothing says so. */
export const percent = (n: number) => (n > 99 && n < 100 ? 'over 99%' : n > 0 && n < 1 ? 'under 1%' : `${Math.round(n)}%`);

/** "2025-06-01" → "June 2025". */
export const monthText = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });

/** "2026-10-16" → "Oct 16, 2026", for tables; running text uses formatRevised() from ./site.ts. */
export const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** [2020, 2021, 2022, 2024] → "2020–2022 and 2024". */
export function yearsText(years: readonly number[]): string {
  const ys = [...new Set(years)].sort((a, b) => a - b);
  const runs: string[] = [];
  for (let i = 0; i < ys.length; ) {
    let j = i;
    while (j + 1 < ys.length && ys[j + 1] === ys[j] + 1) j++;
    runs.push(j > i ? `${ys[i]}–${ys[j]}` : String(ys[i]));
    i = j + 1;
  }
  return listText(runs);
}
