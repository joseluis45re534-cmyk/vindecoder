// Pure helpers for competitor keyword mining (no DB / network), shared by the
// discovery job and the admin API. Kept dependency-free so they're easy to test.
//
// Flow: the admin saves competitor domains → DataForSEO Labs "ranked_keywords"
// returns the Google terms each domain ranks for → we keep on-topic,
// non-brand, winnable terms → they land as review `candidate`s like any other
// discovered keyword, and approved ones are drafted by the blog runner.

import { BRANDS } from '@/lib/brands';
import { COMPETITORS } from '@/lib/comparisons';

export const MAX_COMPETITORS = 15;
export const OWN_DOMAIN = 'carvinlookup.us';

const HOSTNAME = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** "https://www.Carfax.com/blog?x=1" → "carfax.com"; null when it isn't a hostname. */
export function normalizeDomain(input: string): string | null {
  let s = String(input || '').trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, ''); // scheme
  s = s.replace(/^[^@/]*@/, ''); //                 user-info
  s = s.split(/[/?#]/)[0]; //                        path / query / hash
  s = s.replace(/:\d+$/, ''); //                     port
  s = s.replace(/\.$/, '').replace(/^www\d*\./, '');
  if (!HOSTNAME.test(s)) return null;
  return s;
}

/** Parse a pasted list (newline / comma / space separated) or an array. */
export function parseDomainList(input: string | string[]): { domains: string[]; rejected: string[] } {
  const parts = (Array.isArray(input) ? input : String(input || '').split(/[\s,;]+/))
    .map((p) => String(p).trim())
    .filter(Boolean);
  const domains: string[] = [];
  const rejected: string[] = [];
  for (const p of parts) {
    const d = normalizeDomain(p);
    if (!d || d === OWN_DOMAIN || d.endsWith(`.${OWN_DOMAIN}`)) rejected.push(p.slice(0, 100));
    else if (!domains.includes(d)) domains.push(d);
  }
  return { domains, rejected };
}

// Second-level labels that sit under a country TLD (example.co.uk, example.com.au).
const SLD = new Set(['co', 'com', 'net', 'org', 'gov', 'ac', 'edu']);

/** The brand part of a domain: "carfax.com" → "carfax", "shop.example.co.uk" → "example". */
export function brandLabel(domain: string): string {
  const labels = domain.split('.');
  if (labels.length >= 3 && labels[labels.length - 1].length === 2 && SLD.has(labels[labels.length - 2])) {
    return labels[labels.length - 3];
  }
  return labels.length >= 2 ? labels[labels.length - 2] : labels[0];
}

// Report brands we never write blog posts about (comparisons have their own
// /compare pages, and the content pipeline forbids competitor claims).
const KNOWN_BRANDS = [
  ...COMPETITORS.flatMap((c) => [c.slug, c.name.toLowerCase().replace(/\s+/g, '')]),
  'clearvin', 'car fax', 'auto check', 'carvinlookup',
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Brand words to exclude: the known report brands plus each competitor's own
 *  brand label (labels under 4 characters are ignored so "vin.com" can't
 *  knock out every "vin …" term). */
export function brandTerms(domains: string[]): string[] {
  const set = new Set(KNOWN_BRANDS.map((b) => b.toLowerCase()));
  for (const d of domains) {
    const label = brandLabel(d);
    if (label.length >= 4) set.add(label);
  }
  return [...set].filter(Boolean);
}

/** Regex source matching any brand term as a whole word. */
export function brandPatternSource(terms: string[]): string {
  return `(^|[^a-z0-9])(${terms.map(escapeRe).join('|')})([^a-z0-9]|$)`;
}

// Terms worth a blog post on a VIN / vehicle-history site: our check, how-to
// and problem-page topics. DataForSEO "ideas" drift into the wider car
// category, and big competitors rank for a lot of unrelated traffic (car
// washes, dealers, insurance, oil changes), so discovered terms must match one
// of these phrases to be kept. Plate-lookup searches are left out while plate
// search is "launching soon" (a post can't deliver what those searchers want);
// add 'license plates?' / 'plate (lookup|number|search)' back when it ships.
const MAKES = BRANDS.map((b) => escapeRe(b.name.toLowerCase())).join('|');
export const TOPIC_PATTERN_SOURCE =
  '(^|[^a-z])(' +
  [
    'vins?', 'vin numbers?', 'wmi', 'vehicle history', 'car history', 'history reports?',
    'car titles?', 'vehicle titles?', 'title (check|search|history|status|lookup|brands?|washing|transfer)',
    'clean title', 'branded title', 'salvage', 'rebuilt', 'liens?', 'odometer', 'rollback',
    // bare "mileage" is mostly gas mileage / MPG
    'mileage (check|history|rollback|fraud|verification|records?|lookup|report|discrepancy)', '(true|actual|tampered|accurate) mileage',
    // "recall" alone also matches food and product recalls
    `(car|vehicle|auto|vin|safety|nhtsa|open|airbag|takata|engine|transmission|brake|${MAKES}) recalls?`,
    'recalls? (check|lookup|search|list|by vin)', 'accident (history|report|check)', 'flood (damage|damaged|car|cars|vehicles?)', 'flooded (car|cars|vehicles?)',
    'stolen (car|cars|vehicles?)', 'theft', 'totaled', 'total loss', 'lemon (law|car|cars)',
    '(salvage|car|auto|insurance|copart|iaai) auctions?',
    'window stickers?', 'monroney', 'nmvtis',
    // "decoder" alone also matches SAML / URL / message decoders ('vins?' covers "vin decoder")
    '(car|vehicle|auto|motorcycle|trailer|truck|engine|paint|build|option) (codes? )?decod(e|er|ing)', 'curbston(e|er|ers|ing)',
    'buying a used car', 'used car (buying|checklist|inspection|history|scams?|tips|questions|value|price|negotiation)',
    'negotiat(e|ing) (a |the )?used car', 'value (a|my) used car', 'pre.?purchase inspection',
    // Not reliability rankings: there's no citable per-model data, and a post would invite invented stats.
    'most (stolen|totaled|flooded|recalled) (cars?|vehicles?|suvs?|trucks?)',
    'worst (cars?|suvs?|trucks?|car brands?) to buy', 'cars? to avoid',
  ].join('|') +
  ')([^a-z]|$)';

// DataForSEO caps a filter regex at ~1,000 characters, too short for the
// pattern above. This broad pre-filter runs API-side (so the per-domain limit
// is spent on plausible terms); TOPIC_PATTERN_SOURCE is then applied locally.
export const TOPIC_PREFILTER_SOURCE =
  'vin|wmi|histor|title|salvage|rebuilt|lien|odometer|mileage|rollback|recall|accident|flood|stolen|theft|' +
  'totaled|total loss|lemon|auction|sticker|monroney|decod|nmvtis|curbston|used car|inspection|most |worst |to avoid';

// Local / shopping / account phrasing we can't (and shouldn't) rank a blog post for.
export const EXCLUDE_PATTERN_SOURCE =
  'near me|close to me|for sale|dealers?hip|dealers?( |$)|login|log in|sign in|coupon|promo code|customer service|phone number|blue book|kbb|gas mileage|mpg|fuel economy';

const TOPIC_RE = new RegExp(TOPIC_PATTERN_SOURCE);
const EXCLUDE_RE = new RegExp(EXCLUDE_PATTERN_SOURCE);

export const isOnTopic = (term: string) => TOPIC_RE.test(term.toLowerCase());
export const isExcluded = (term: string) => EXCLUDE_RE.test(term.toLowerCase());

// Filler words that don't change what a searcher wants ("check vin for free"
// and "free car vin check" are one search intent).
const FILLER = new Set([
  'a', 'an', 'the', 'to', 'for', 'of', 'on', 'in', 'by', 'my', 'your', 'i', 'do', 'can', 'is', 'are', 'with',
  'number', 'numbers', 'no', 'car', 'cars', 'vehicle', 'vehicles', 'auto', 'online', 'website', 'site',
  's', 'us', 'usa', 'america', 'american', 'united', 'states', 'common', 'commonly', 'top', 'list',
  'what', 'whats', 'which', 'there', 'get', 'does', 'it', 'you', 'be',
]);
// Synonyms that point at the same search (checked on the raw word and its stem).
const ALIASES: Record<string, string> = {
  ncbi: 'nicb', vins: 'vin', identification: 'vin', chevy: 'chevrolet', vw: 'volkswagen',
  where: 'find', locate: 'find', location: 'find', //  "where is the vin" = "find the vin"
  decipher: 'decod', breakdown: 'decod', interpret: 'decod', read: 'decod', // "read/decipher a vin" = "decode a vin"
  meaning: 'mean', means: 'mean', definition: 'mean', defin: 'mean',
};

function stem(w: string): string {
  if (w.length <= 4) return w;
  return w.replace(/(ing|ers|er|es|ed|s|e)$/, '');
}

/** Order-insensitive key for a term's search intent, used to keep one keyword
 *  per intent (no two posts competing for the same search). */
export function intentKey(term: string): string {
  const words = term
    .toLowerCase()
    .replace(/\blook ?up\b/g, 'lookup')
    .replace(/\btop \d+\b/g, ' ') //        "top 10 most stolen cars" = "most stolen cars"
    .replace(/\bwhat (is|does)\b/g, ' mean ') // "what is a branded title" = "branded title meaning"
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !FILLER.has(w) && !/^(19|20)\d\d$/.test(w)) // years: "most stolen cars 2026"
    .map((w) => {
      const s = stem(w);
      return ALIASES[w] || ALIASES[s] || s;
    });
  return [...new Set(words)].sort().join(' ');
}
