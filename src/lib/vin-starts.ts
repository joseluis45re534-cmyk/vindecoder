import { BRAND_WMIS, type BrandWmi } from '@/lib/brand-wmis';

const NA = ['United States', 'Canada', 'Mexico'];
const rank = (region: string) => (NA.includes(region) ? NA.indexOf(region) : NA.length);

/**
 * A brand's manufacturer codes (scripts/fetch-brand-wmis.mjs) and what its VINs start with.
 *
 * `wmis`: the brand's own codes first (codes vPIC lists under the brand but another company registered, such as FCA codes
 * under Volkswagen, go last), then North American regions (what U.S. buyers mostly see), then by code.
 *
 * `commonStarts`: the two-character starts most common among the brand's OWN codes in vPIC (Ford: 1F, 2F, 3F; Toyota: JT,
 * 5T, 4T). That is a statement about vPIC's list, not about how many cars carry each code. Empty when no start repeats:
 * name up to three own codes instead (Tesla: 5YJ, 7G2, 7SA).
 */
export function vinStarts(slug: string): { wmis: BrandWmi[]; own: BrandWmi[]; commonStarts: string[]; allOneStart: boolean } {
  const wmis = [...(BRAND_WMIS[slug] ?? [])].sort(
    (a, b) => Number(b.own) - Number(a.own) || rank(a.region) - rank(b.region) || a.region.localeCompare(b.region) || a.wmi.localeCompare(b.wmi),
  );
  const own = wmis.filter((w) => w.own);
  const counts = new Map<string, { n: number; best: number }>();
  for (const w of own) {
    const s = counts.get(w.wmi.slice(0, 2)) ?? { n: 0, best: NA.length };
    counts.set(w.wmi.slice(0, 2), { n: s.n + 1, best: Math.min(s.best, rank(w.region)) });
  }
  const repeated = [...counts.entries()]
    .filter(([, s]) => s.n >= 2)
    .sort((a, b) => b[1].n - a[1].n || a[1].best - b[1].best || a[0].localeCompare(b[0]));
  // Top three, but never split a tie: starts exactly as common as the third
  // are named too (up to five); past that, only the strictly more common ones.
  const cut = repeated[2]?.[1].n ?? 0;
  const withTies = repeated.filter(([, s]) => s.n >= cut);
  const commonStarts = (withTies.length <= 5 ? withTies : repeated.filter(([, s]) => s.n > cut)).map(([p]) => p);
  return { wmis, own, commonStarts, allOneStart: commonStarts.length === 1 && counts.get(commonStarts[0])?.n === own.length };
}
