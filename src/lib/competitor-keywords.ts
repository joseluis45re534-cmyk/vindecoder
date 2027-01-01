// Pure helpers for competitor keyword mining (no DB / network), shared by the
// discovery job and the admin API. Kept dependency-free so they're easy to test.
//
// Flow: the admin saves competitor domains → DataForSEO Labs "ranked_keywords"
// returns the Google terms each domain ranks for → we keep on-topic,
// non-brand, winnable terms → they land as review `candidate`s like any other
// discovered keyword, and approved ones are drafted by the blog runner.

import { BRANDS } from '@/lib/brands';
import { COMPETITORS } from '@/lib/comparisons';
import { MODEL_MAKES } from '@/lib/model-catalogue';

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
  'fax', 'vin check pro', 'vincheckpro', // "fax vin" is Carfax with the brand cut off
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
// of these phrases to be kept. "vin" alone lets plate-lookup phrasings in
// ("lookup plate by vin"), so isExcluded() drops them while plate search is
// "launching soon" (see NOT_LIVE_SOURCE below).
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

// Checked locally only — not sent to DataForSEO, whose filter regex is capped
// at ~1,000 characters.
//
// Lookups a post can't deliver: plate search and window-sticker lookup are
// "launching soon" (the Dec 2026 queue had 18 plate phrasings) — drop those two
// when they ship — and the report has no owner names or addresses.
const NOT_LIVE_SOURCE = [
  'licen[cs]e plates?', 'number plates?', 'tag numbers?',
  'plates? (numbers?|lookup|look up|search|check)', 'plates? (to|by|from|with|using) (a |the )?vin',
  '(by|from|with|using|to) (a |the )?(licen[cs]e |number )?plates?',
  '(window )?stickers? (by|from|for|with|using) (a |the )?vin', 'window stickers? (lookup|look up|search|finder)',
  'msrp (by|from|with|using) (a |the )?vin', 'original msrp', 'licen[cs]e (numbers? )?(to|by|from) (a |the )?vin',
  'owners? (by|from|with|using|via) (a |the )?vins?', 'who owns', 'how many owners', 'number of (previous )?owners',
  '(find|lookup|look up|search|get|identify|locate) (the |an? )?(registered |previous |current |car |vehicle )?owners?',
  'owners? (name|names|address|info|information|lookup|look up|search|details|history)',
].join('|');
// One state or city: such a post needs that place's own data or rules, which the
// writer may state only from a verified source — the facts pack has none, so the
// "most stolen cars in Texas / NYC / …" posts could only say no local ranking
// existed. Two-letter codes that are also everyday words or units (in, or, me,
// oh, ok, hi, al, de, co, la, ma, mi, mo, dc…) are left out.
const PLACES = [
  'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'florida', 'georgia',
  'hawaii', 'idaho', 'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine', 'maryland',
  'massachusetts', 'michigan', 'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire',
  'new jersey', 'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio', 'oklahoma', 'oregon', 'pennsylvania',
  'rhode island', 'south carolina', 'south dakota', 'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington',
  'west virginia', 'wisconsin', 'wyoming', 'district of columbia', 'puerto rico',
  'fl', 'il', 'pa', 'tx', 'ny', 'nyc', 'nj', 'nc', 'sc', 'ca', 'az', 'nv', 'ga', 'tn', 'wa', 'va', 'mn', 'wi', 'ky',
  'chicago', 'philadelphia', 'philly', 'houston', 'dallas', 'austin', 'san antonio', 'san diego', 'los angeles',
  'san francisco', 'san jose', 'phoenix', 'atlanta', 'miami', 'detroit', 'seattle', 'denver', 'boston', 'las vegas',
  'baltimore', 'memphis', 'nashville', 'new orleans', 'brooklyn', 'bronx', 'queens', 'manhattan', 'long island',
  'by state', 'each state', 'every state', 'per state', 'state by state',
  'cities', 'by city', 'each city', 'every city', 'per city', 'metro areas?', 'by county', 'counties',
];
const NOT_LIVE_RE = new RegExp(`(^|[^a-z])(${NOT_LIVE_SOURCE})([^a-z]|$)`);
const PLACE_RE = new RegExp(`(^|[^a-z])(${PLACES.map(escapeRe).join('|')})([^a-z]|$)`);

const TOPIC_RE = new RegExp(TOPIC_PATTERN_SOURCE);
const EXCLUDE_RE = new RegExp(EXCLUDE_PATTERN_SOURCE);

export const isOnTopic = (term: string) => TOPIC_RE.test(term.toLowerCase());
export const isNotLiveLookup = (term: string) => NOT_LIVE_RE.test(term.toLowerCase());
export const isPlaceSpecific = (term: string) => PLACE_RE.test(term.toLowerCase());
/** Local/shopping phrasing, lookups we don't offer yet, and one-place versions of a topic. */
export const isExcluded = (term: string) => {
  const t = term.toLowerCase();
  return EXCLUDE_RE.test(t) || NOT_LIVE_RE.test(t) || PLACE_RE.test(t);
};

// Words that don't change what a searcher wants on a VIN site: grammar, "free",
// "how to", "vin" itself ("check vin for free" = "free car vin check").
const FILLER = new Set([
  'a', 'an', 'the', 'to', 'for', 'of', 'on', 'in', 'by', 'my', 'your', 'i', 'do', 'can', 'is', 'are', 'with', 'from',
  'at', 'and', 'or', 'vs', 'per', 'via',
  'number', 'numbers', 'no', 'car', 'cars', 'vehicle', 'vehicles', 'auto', 'autos', 'automobile', 'truck', 'trucks',
  'online', 'website', 'site', 'vin', 'vins',
  's', 'us', 'usa', 'america', 'american', 'united', 'state', 'states', 'common', 'commonly', 'frequently', 'often', 'top', 'list', 'lists',
  'what', 'whats', 'which', 'there', 'get', 'does', 'it', 'you', 'be', 'how', 'why', 'when', 'who', 'tell', 'have', 'has',
  'had', 'if', 'been', 'was', 'were', 'will', 'should', 'need', 'this', 'that', 'its', 'any', 'all', 'about',
  'know', 'way', 'ways', 'free', 'best', 'easy', 'quick', 'fast', 'instant', 'full', 'complete', 'guide', 'tips', 'tip',
  'help', 'step', 'steps', 'info', 'information', 'details', 'description', 'explained', 'pro', 'official', 'legit',
  'run', 'pull', 'see', 'view', 'show', 'use', 'using', 'used', 'make', 'makes', 'model', 'models', 'type', 'types', 'kind',
]);
// The generic VIN-site actions — check, look up, search, decode, read, report,
// history, meaning, codes — all map to this and are then dropped: "harley vin
// decoder", "free harley davidson vin check" and "look up harley davidson by vin
// number" are one post.
const GENERIC = 'check';
// Synonyms that point at the same search (checked on the raw word and its stem).
const ALIASES: Record<string, string> = {
  ncbi: 'nicb', chevy: 'chevrolet', vw: 'volkswagen', benz: 'merced', davidson: 'harley',
  where: 'find', locate: 'find', locat: 'find', location: 'find', //  "where is the vin" = "find the vin"
  bike: 'motorcycl', motorbike: 'motorcycl', motorhome: 'rv', rvs: 'rv', atvs: 'atv', color: 'paint', colour: 'paint',
  theft: 'stolen', mileag: 'odomet', old: 'classic', older: 'classic', antique: 'classic', vintag: 'classic',
  national: 'nhtsa', highway: 'nhtsa', traffic: 'nhtsa', safety: 'nhtsa', administration: 'nhtsa',
  lookup: GENERIC, search: GENERIC, decod: GENERIC, decipher: GENERIC, deciph: GENERIC, breakdown: GENERIC,
  interpret: GENERIC, read: GENERIC, report: GENERIC, history: GENERIC, code: GENERIC,
  identification: GENERIC, identif: GENERIC, identifi: GENERIC, identify: GENERIC,
  mean: GENERIC, meaning: GENERIC, definition: GENERIC, defin: GENERIC,
};
// Makes written as two words become one token, so "land rover" can be matched
// like "ford" ("Harley-Davidson" = "harley", "Mercedes-Benz" = "mercedes").
const MULTIWORD_MAKES: [RegExp, string][] = [
  [/\bland[ -]rover\b/g, 'landrover'], [/\bmercedes[ -]benz\b/g, 'mercedes'], [/\bharley[ -]davidson\b/g, 'harley'],
  [/\bcan[ -]am\b/g, 'canam'], [/\bgeneral motors\b/g, 'gm'], [/\balfa romeo\b/g, 'alfaromeo'],
  [/\baston martin\b/g, 'astonmartin'], [/\brolls[ -]royce\b/g, 'rollsroyce'],
];
// "find X by VIN" is a lookup ("find the transmission by vin"); "find the VIN"
// on its own is about where the number is.
const BY_VIN = /\b(by|from|with|using|via|through) (the |a |my |your )?vins?\b/;
// "VIN starts with 4" asks what the first characters (the WMI) mean.
const STARTS_WITH = /\b(start|starts|starting|begin|begins|beginning) with\b/;
// Makes whose VIN searches are about motorcycles: "kawasaki motorcycle vin" = "kawasaki vin". Without Yamaha here, a
// second Yamaha post was written two days after the first (Jan 2027).
const MOTORCYCLE_MAKES = new Set(['harley', 'kawasaki', 'yamaha', 'suzuki', 'ducati', 'triumph', 'ktm', 'aprilia', 'husqvarna', 'buell']);

/** Light stemmer: plural first, then one verb/noun ending ("readings" → "read"). */
function stem(w: string): string {
  if (w.length <= 4) return w;
  let s = w;
  if (s.endsWith('ies')) s = `${s.slice(0, -3)}y`;
  else if (/[^s]s$/.test(s)) s = s.slice(0, -1);
  if (s.length <= 4) return s;
  return s.replace(/(ing|er|ed|e)$/, '');
}

/** Order-insensitive key for a term's search intent, used to keep one keyword
 *  per intent (no two posts competing for the same search). Generic VIN-check
 *  terms ("free vin lookup", "vehicle history report") give an empty key: the
 *  home page and /vin-decoder already cover them. */
export function intentKey(term: string): string {
  const toks = intentTokens(term);
  // "Jeep CJ7" = "CJ7": a model code says whose it is.
  const named = toks.some((t) => /^(?=.*[a-z])(?=.*\d)[a-z\d]+$/.test(t) && !/^\d+(st|nd|rd|th)$/.test(t));
  return (named ? toks.filter((t) => !makeTokens().some(({ make }) => make.has(t))) : toks).join(' ');
}

function intentTokens(term: string): string[] {
  let t = term.toLowerCase();
  if (/\bvins?\b/.test(t) && STARTS_WITH.test(t)) return ['wmi'];
  for (const [re, to] of MULTIWORD_MAKES) t = t.replace(re, to);
  const byVin = BY_VIN.test(t);
  const words = t
    .replace(/\blook[ -]?ups?\b/g, 'lookup')
    .replace(/\bmotor bikes?\b/g, 'motorbike')
    .replace(/\bvin (number )?(plate|tag|label|stamp)s?\b/g, 'vin location') // "cj7 vin plate" = "where is the vin on a cj7"
    .replace(/\b([a-z]{1,3})-(\d{1,4})\b/g, '$1$2') // "F-150" = "f150", "CX-5" = "cx5"
    .replace(/\btop \d+\b/g, ' ') //        "top 10 most stolen cars" = "most stolen cars"
    .replace(/\bwhat (is|does|are)\b/g, ' mean ') // "what is a branded title" = "branded title meaning"
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !FILLER.has(w) && !/^(19|20)\d\d$/.test(w)) // years: "most stolen cars 2026"
    .map((w) => {
      const s = stem(w);
      const a = ALIASES[w] || ALIASES[s] || s;
      return a === 'find' && byVin ? GENERIC : a;
    })
    .filter((w) => w !== GENERIC);
  const set = new Set(words);
  if (words.some((w) => MOTORCYCLE_MAKES.has(w))) set.delete('motorcycl');
  // "vin year f" asks for one line of the year table: the same search as "vin year".
  if (set.has('year')) for (const w of words) if (w.length === 1) set.delete(w);
  return [...set].sort();
}

// Brand and model pages (/vin-check/[brand], /vin-check/[brand]/[model]) already
// answer "<make> VIN decoder / check / lookup" with the make's NHTSA data, so a
// blog post on one would compete with them. A term is theirs when, after the
// make and that make's model names are taken out, at most one other word is left
// and it isn't a subject of its own ("ford ecosport vin" is the Ford page;
// "honda paint code by vin" is not). The pages also show NHTSA recalls,
// complaints and crash-test ratings and point to where the VIN is, so those
// words don't count ("ford recalls", "camry safety rating" are theirs). A model
// name without its make counts only when nothing else is left ("silverado vin
// decoder" yes, "golf cart vin" no).
const PAGE_ANSWERS = new Set(['recall', 'complaint', 'problem', 'rat', 'crash', 'test', 'star', 'nhtsa', 'find', 'wmi', 'year']);
const OWN_SUBJECT = new Set([
  'stolen', 'salvag', 'flood', 'lien', 'accident', 'damag', 'odomet', 'titl', 'rebuilt', 'total', 'lemon',
  'warranty', 'paint', 'transmission', 'engin', 'build', 'sheet', 'spec', 'option', 'equipment', 'own', 'registration',
  'valu', 'pric', 'cost', 'worth', 'stick', 'msrp', 'tire', 'battery',
  'key', 'part', 'airbag', 'auction', 'insuranc', 'inspection', 'emission', 'smog', 'export', 'import', 'clon', 'fraud',
  'scam', 'curbston', 'motorcycl', 'atv', 'rv', 'trail', 'boat', 'scoot', 'dirt', 'semi', 'classic',
]);
interface MakeTokens { make: Set<string>; models: string[][] }
let makeTokensCache: MakeTokens[] | null = null;
function makeTokens(): MakeTokens[] {
  if (makeTokensCache) return makeTokensCache;
  const extra: Record<string, string[]> = { chevrolet: ['gm'], gmc: ['gm'], buick: ['gm'], cadillac: ['gm'] };
  makeTokensCache = BRANDS.map((b) => ({
    make: new Set([...intentTokens(b.name), ...intentTokens(b.slug), ...(extra[b.slug] ?? [])]),
    models: (MODEL_MAKES.find((m) => m.slug === b.slug)?.models ?? [])
      .map((m) => intentTokens(m.name))
      .filter((toks) => toks.length > 0),
  }));
  return makeTokensCache;
}
const distinctive = (tok: string) => tok.length >= 3 && !/^\d+$/.test(tok);

export function coveredByMakePage(term: string): boolean {
  const toks = intentTokens(term);
  if (!toks.length) return false;
  for (const { make, models } of makeTokens()) {
    const left = new Set(toks.filter((t) => !PAGE_ANSWERS.has(t)));
    const hasMake = toks.some((t) => make.has(t));
    if (hasMake) {
      for (const t of make) left.delete(t);
      for (const m of models) for (const t of m) left.delete(t);
      if (left.size === 0 || (left.size === 1 && !OWN_SUBJECT.has([...left][0]))) return true;
      continue;
    }
    for (const m of models) {
      const key = m.filter(distinctive);
      if (!key.length || !key.every((t) => left.has(t))) continue;
      const rest = new Set(left);
      for (const t of m) rest.delete(t);
      if (rest.size === 0) return true;
    }
  }
  return false;
}
