// Automated keyword discovery: mine new search terms via DataForSEO, filter by
// opportunity (volume vs difficulty vs intent), dedupe against what we already
// target, and drop them into the `keywords` table as `candidate` rows for admin
// review. Approved candidates → `queued` → the blog-runner drafts posts for
// them. This is how we rank with content instead of buying backlinks.
//
// Two sources:
//   • category clusters — seed phrases from our own data (brands, checks, …)
//   • competitor domains — the Google terms a competitor ranks for
//     (DataForSEO Labs ranked_keywords), kept only when on-topic and not a brand

import { getDb, type DB, type Env } from '@/db';
import { keywords, posts } from '@/db/schema';
import {
  keywordIdeas, keywordSuggestions, rankedKeywords, isConfigured, type DiscoveredKeyword,
} from '@/lib/dataforseo';
import {
  MAX_COMPETITORS, TOPIC_PREFILTER_SOURCE, EXCLUDE_PATTERN_SOURCE,
  brandPatternSource, brandTerms, coveredByMakePage, intentKey, isExcluded, isOnTopic, normalizeDomain,
} from '@/lib/competitor-keywords';
import { BRANDS } from '@/lib/brands';
import { CHECK_PAGES } from '@/lib/checks';
import { HOW_TO_GUIDES } from '@/lib/how-to';
import { COMPETITORS } from '@/lib/comparisons';
import { PROBLEM_PAGES } from '@/lib/problem-pages';

export type Cluster = 'brands' | 'checks' | 'how-to' | 'problems';
export const ALL_CLUSTERS: Cluster[] = ['brands', 'checks', 'how-to', 'problems'];
/** `keywords.cluster` value for terms mined from competitor domains. */
export const COMPETITOR_CLUSTER = 'competitors';

const lc = (s: string) => s.trim().toLowerCase();
const uniq = (a: string[]) => [...new Set(a.map(lc).filter(Boolean))];

// Curated seed phrases per cluster, derived from our source-of-truth data. Kept
// focused (one DataForSEO "ideas" call per cluster returns terms related to the
// whole group) plus one long-tail "suggestions" call on the strongest seed.
export function seedsForCluster(cluster: Cluster): { seeds: string[]; longTailSeed: string } {
  switch (cluster) {
    case 'brands': {
      const brandSeeds = BRANDS.slice(0, 10).map((b) => `${lc(b.name)} vin check`);
      return {
        seeds: uniq(['vin check', 'vin number lookup', 'vehicle history report', 'car history report', ...brandSeeds]),
        longTailSeed: 'vin check',
      };
    }
    case 'checks': {
      const checkSeeds = CHECK_PAGES.map((c) => lc(c.name));
      return { seeds: uniq(checkSeeds), longTailSeed: 'salvage title check' };
    }
    case 'how-to': {
      const guideSeeds = HOW_TO_GUIDES.map((g) => lc(g.keyword)).filter(Boolean);
      return { seeds: uniq(['how to check a vin', 'how to read a vin', ...guideSeeds]).slice(0, 20), longTailSeed: 'how to check a vin' };
    }
    case 'problems': {
      const problemSeeds = PROBLEM_PAGES.map((p) => lc(p.name));
      const competitorSeeds = COMPETITORS.slice(0, 4).map((c) => `${lc(c.name)} alternative`);
      return {
        seeds: uniq([...problemSeeds, 'most stolen cars', 'worst cars to buy', 'most reliable used cars', ...competitorSeeds]),
        longTailSeed: 'most stolen cars',
      };
    }
  }
}

export interface DiscoverOptions {
  clusters?: Cluster[];
  minVolume?: number; //     default 50
  maxDifficulty?: number; // default 45 (0-100; unknown difficulty passes)
  perCallLimit?: number; //  default 120 results per DataForSEO call
  maxInsert?: number; //     safety cap on rows inserted per run (default 250)
  includeLongTail?: boolean; // also run a suggestions call per cluster (default true)
  onTopicOnly?: boolean; //  keep only VIN / vehicle-history topics (default true)
}

export interface CompetitorDiscoverOptions {
  domains: string[];
  minVolume?: number; //      default 50
  maxDifficulty?: number; //  default 45 (100 = no limit)
  maxPosition?: number; //    keep terms the competitor ranks top-N for (default 20)
  perDomainLimit?: number; // results per domain, highest volume first (default 200)
  maxInsert?: number; //      default 150
  onTopicOnly?: boolean; //   keep only VIN / vehicle-history topics (default true)
}

export interface DiscoverySummary {
  configured: boolean;
  clusters: string[];
  domains?: { domain: string; fetched: number; error?: string }[];
  apiCalls: number;
  fetched: number; //         raw terms returned
  candidates: number; //      passed filters + deduped
  inserted: number; //        written to keywords as `candidate`
  skippedExisting: number; // already a keyword/post, or covered by an existing page
  skippedFiltered: number; // brand names, off-topic, local/shopping, one-word terms
  skippedDuplicate: number; // same search intent as a better-scoring term in this run
  topInserted: { term: string; volume: number; difficulty: number; intent: string; score: number; cluster: string; source: string }[];
  errors: string[];
}

interface Collected {
  k: DiscoveredKeyword;
  cluster: string;
  source: string;
  boost?: number; // score multiplier (several competitors rank for it)
}

/** Opportunity score: reward volume, penalize difficulty. Unknown difficulty
 *  (-1) treated as 50 (neutral). Stored in keywords.priority so the runner can
 *  draft the highest-value terms first. */
function scoreOf(k: DiscoveredKeyword): number {
  const diff = k.difficulty < 0 ? 50 : Math.min(100, Math.max(0, k.difficulty));
  return Math.round(k.volume * ((100 - diff) / 100));
}

function slugify(s: string): string {
  return lc(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function emptySummary(env: Partial<Env>, clusters: string[]): DiscoverySummary {
  return {
    configured: isConfigured(env),
    clusters, apiCalls: 0, fetched: 0, candidates: 0, inserted: 0,
    skippedExisting: 0, skippedFiltered: 0, skippedDuplicate: 0, topInserted: [], errors: [],
  };
}

/** Terms an existing page already targets — a blog post on them would compete
 *  with our own page (no self-cannibalization). Exact matches only. */
function pageCoveredTerms(): Set<string> {
  const s = new Set<string>([
    'vin check', 'vin lookup', 'vin decoder', 'vin number lookup', 'vehicle history report',
    'car history report', 'license plate lookup', 'window sticker lookup', 'window sticker',
    'most stolen cars', 'worst cars to buy', // /most-stolen-cars, /worst-cars-to-buy
    'most recalled cars', 'cars with the most recalls', 'cars with most recalls', 'car brands with most recalls', // /most-recalled-cars
    'cars to avoid', 'cars to avoid buying', 'model years to avoid', // /worst-cars-to-buy, /years-to-avoid
    'total loss threshold', 'total loss percentage by state', 'total loss formula states', 'what percentage of damage totals a car', // /total-loss-threshold-by-state
    'average mileage per year', 'average miles per year', 'average car mileage per year', 'average mileage by year', 'average mileage on a car', 'good mileage for a used car', // /average-car-mileage
    'semi truck vin lookup', 'truck vin check', 'commercial truck vin check', 'commercial vehicle vin lookup', 'truck accident history by vin', // /semi-truck-vin-check
    'vin inspection', 'vin verification by state', 'which states require vin inspection', 'what states require a vin inspection', // /vin-inspection-by-state
    // /vin-decoder explains each position (model year, plant, WMI) and decodes via NHTSA's vPIC
    'vin year', 'vin year chart', 'model year by vin', 'nhtsa vin decoder', 'vin specs', 'vin plant code',
    // guides merged into check pages (Dec 2026); their old searches stay with the page
    'how to find a stolen car', 'check if a car is stolen',
  ]);
  for (const c of CHECK_PAGES) s.add(lc(c.name));
  for (const g of HOW_TO_GUIDES) if (g.keyword) s.add(lc(g.keyword));
  for (const p of PROBLEM_PAGES) s.add(lc(p.name));
  for (const b of BRANDS) {
    const n = lc(b.name);
    s.add(`${n} vin check`);
    s.add(`${n} vin decoder`);
    s.add(`${n} vin lookup`);
  }
  return s;
}

/** The searches our pages and posts already answer, as intentKey()s. `written`: the keyword of every post. */
function takenIntents(written: readonly (string | null)[]): Set<string> {
  const keys = new Set<string>();
  for (const t of pageCoveredTerms()) keys.add(intentKey(t));
  for (const t of written) if (t) keys.add(intentKey(t));
  return keys;
}

/**
 * The queued keywords (best first) that must not become a post: a page, a post or a better keyword in the queue
 * already answers their search, and two pages on one search compete with each other. Keywords are approved weeks
 * before they are written, so what was free then may be taken by now. One that somebody typed in has no source and stays.
 */
export function competingKeywords<K extends { term: string; source: string | null }>(queue: readonly K[], written: readonly (string | null)[]): K[] {
  const taken = takenIntents(written);
  return queue.filter((k) => {
    const key = intentKey(k.term);
    if (k.source && k.source !== 'manual' && (!key || taken.has(key) || coveredByMakePage(k.term))) return true;
    taken.add(key);
    return false;
  });
}

function saveErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const cause = err instanceof Error && err.cause instanceof Error ? ` (${err.cause.message})` : '';
  const full = `${msg}${cause}`;
  if (/no column named|has no column|no such column/i.test(full)) {
    return 'Saving keywords failed: the database is missing a schema migration. Run `npx wrangler d1 migrations apply carvinlookup-db --remote`, then try again.';
  }
  return `Saving keywords failed: ${full.slice(0, 300)}`;
}

/** Filter → dedupe → score → insert as `candidate`s. Inserts go through
 *  db.batch() so a run is a handful of D1 queries, not one per term. */
async function saveCandidates(
  db: DB,
  collected: Collected[],
  opts: { minVolume: number; maxDifficulty: number; maxInsert: number; brandRe: RegExp },
  summary: DiscoverySummary,
): Promise<void> {
  const [existingKw, existingPosts] = await Promise.all([
    db.select({ term: keywords.term }).from(keywords),
    db.select({ slug: posts.slug, keyword: posts.keyword }).from(posts),
  ]);
  // Exact terms and search intents we already target (keywords, posts, pages).
  const takenKeys = takenIntents([...existingKw.map((k) => k.term), ...existingPosts.map((p) => p.keyword)]);
  const takenSlugs = new Set(existingPosts.map((p) => p.slug));

  // One keyword per search intent ("check vin for free" / "free car vin check"
  // would be two posts competing for one search); keep the highest-scoring.
  const byIntent = new Map<string, Collected & { score: number }>();
  for (const c of collected) {
    const { k } = c;
    const term = lc(k.keyword);
    if (term.length < 6 || term.length > 120) continue; //          too short/long
    if (k.intent === 'navigational') continue; //                    skip brand-nav ("carfax login")
    if (k.difficulty >= 0 && k.difficulty > opts.maxDifficulty) continue; // too hard
    if (k.volume < opts.minVolume) continue;
    if (!term.includes(' ') || opts.brandRe.test(term) || isExcluded(term)) { summary.skippedFiltered++; continue; } // one word = too vague
    const key = intentKey(term);
    if (!key || takenKeys.has(key) || takenSlugs.has(slugify(term)) || coveredByMakePage(term)) { summary.skippedExisting++; continue; }
    const score = Math.round(scoreOf(k) * (c.boost ?? 1));
    const prev = byIntent.get(key);
    if (prev) summary.skippedDuplicate++;
    if (!prev || score > prev.score) byIntent.set(key, { ...c, score });
  }
  const ranked = [...byIntent.values()].sort((a, b) => b.score - a.score).slice(0, opts.maxInsert);
  summary.candidates = ranked.length;

  const CHUNK = 50;
  for (let i = 0; i < ranked.length; i += CHUNK) {
    const chunk = ranked.slice(i, i + CHUNK);
    const stmts = chunk.map(({ k, cluster, source, score }) =>
      db.insert(keywords).values({
        id: crypto.randomUUID(),
        term: k.keyword,
        intent: k.intent,
        priority: score,
        status: 'candidate',
        search_volume: k.volume,
        difficulty: k.difficulty < 0 ? null : k.difficulty,
        cpc: k.cpc || null,
        source,
        cluster,
      }).onConflictDoNothing().returning({ id: keywords.id }),
    );
    try {
      const results = (await db.batch(stmts as unknown as Parameters<DB['batch']>[0])) as unknown as unknown[][];
      results.forEach((rows, j) => {
        if (!Array.isArray(rows) || !rows.length) return; // UNIQUE conflict — already there
        summary.inserted++;
        if (summary.topInserted.length < 15) {
          const { k, cluster, source, score } = chunk[j];
          summary.topInserted.push({ term: k.keyword, volume: k.volume, difficulty: k.difficulty, intent: k.intent, score, cluster, source });
        }
      });
    } catch (err) {
      summary.errors.push(saveErrorMessage(err));
      break; // the next chunk would fail the same way
    }
  }
}

export async function discoverKeywords(env: Partial<Env>, opts: DiscoverOptions = {}): Promise<DiscoverySummary> {
  const clusters = (opts.clusters?.length ? opts.clusters : ALL_CLUSTERS).filter((c) => ALL_CLUSTERS.includes(c));
  const minVolume = opts.minVolume ?? 50;
  const maxDifficulty = opts.maxDifficulty ?? 45;
  const perCallLimit = opts.perCallLimit ?? 120;
  const maxInsert = opts.maxInsert ?? 250;
  const includeLongTail = opts.includeLongTail ?? true;
  const onTopicOnly = opts.onTopicOnly ?? true;

  const summary = emptySummary(env, clusters);
  if (!summary.configured) {
    summary.errors.push('DataForSEO not configured (set DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD).');
    return summary;
  }
  if (!env.DB) {
    summary.errors.push('No database bound — cannot store discovered keywords.');
    return summary;
  }
  const db = getDb(env as { DB: D1Database });

  // Collect raw terms per cluster.
  const collected: Collected[] = [];
  for (const cluster of clusters) {
    const { seeds, longTailSeed } = seedsForCluster(cluster);
    try {
      const ideas = await keywordIdeas(env, seeds, { limit: perCallLimit, minVolume });
      summary.apiCalls++;
      for (const k of ideas) collected.push({ k, cluster, source: 'dataforseo:ideas' });
    } catch (err) {
      summary.errors.push(`${cluster} ideas: ${(err as Error).message}`);
    }
    if (includeLongTail) {
      try {
        const sugg = await keywordSuggestions(env, longTailSeed, { limit: perCallLimit, minVolume });
        summary.apiCalls++;
        for (const k of sugg) collected.push({ k, cluster, source: 'dataforseo:suggestions' });
      } catch (err) {
        summary.errors.push(`${cluster} suggestions: ${(err as Error).message}`);
      }
    }
  }
  summary.fetched = collected.length;

  // "Ideas" drift into the wider car category (car washes, insurance, dealers).
  const kept = onTopicOnly
    ? collected.filter((c) => {
        if (isOnTopic(c.k.keyword)) return true;
        summary.skippedFiltered++;
        return false;
      })
    : collected;

  const brandRe = new RegExp(brandPatternSource(brandTerms([])));
  await saveCandidates(db, kept, { minVolume, maxDifficulty, maxInsert, brandRe }, summary);
  return summary;
}

/** Mine the Google terms competitor domains rank for and store the on-topic,
 *  non-brand, winnable ones as review candidates (cluster "competitors"). */
export async function discoverCompetitorKeywords(env: Partial<Env>, opts: CompetitorDiscoverOptions): Promise<DiscoverySummary> {
  const domains = [...new Set(opts.domains.map((d) => normalizeDomain(d)).filter((d): d is string => !!d))].slice(0, MAX_COMPETITORS);
  const minVolume = opts.minVolume ?? 50;
  const maxDifficulty = opts.maxDifficulty ?? 45;
  const maxPosition = Math.min(100, Math.max(1, opts.maxPosition ?? 20));
  const perDomainLimit = Math.min(1000, Math.max(10, opts.perDomainLimit ?? 200));
  const maxInsert = opts.maxInsert ?? 150;
  const onTopicOnly = opts.onTopicOnly ?? true;

  const summary = emptySummary(env, [COMPETITOR_CLUSTER]);
  summary.domains = [];
  if (!summary.configured) {
    summary.errors.push('DataForSEO not configured (set DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD).');
    return summary;
  }
  if (!env.DB) {
    summary.errors.push('No database bound — cannot store discovered keywords.');
    return summary;
  }
  if (!domains.length) {
    summary.errors.push('Add at least one competitor domain (e.g. example.com).');
    return summary;
  }
  const db = getDb(env as { DB: D1Database });

  const brandSource = brandPatternSource(brandTerms(domains));
  const brandRe = new RegExp(brandSource);
  const excludeRegex = `${EXCLUDE_PATTERN_SOURCE}|${brandSource}`;

  // term → keyword + every competitor ranking for it (best position first).
  const merged = new Map<string, { k: DiscoveredKeyword; hits: { domain: string; position: number }[] }>();
  const runDomain = async (domain: string) => {
    try {
      const rows = await rankedKeywords(env, domain, {
        limit: perDomainLimit, minVolume, maxPosition, maxDifficulty,
        includeRegex: onTopicOnly ? TOPIC_PREFILTER_SOURCE : undefined,
        excludeRegex,
      });
      summary.apiCalls++;
      summary.domains!.push({ domain, fetched: rows.length });
      summary.fetched += rows.length;
      for (const r of rows) {
        const term = lc(r.keyword);
        // Same filters again locally, in case the API ignored one.
        if ((onTopicOnly && !isOnTopic(term)) || isExcluded(term) || brandRe.test(term)) { summary.skippedFiltered++; continue; }
        const entry = merged.get(term) || { k: r, hits: [] };
        if (!entry.hits.some((h) => h.domain === domain)) entry.hits.push({ domain, position: r.position });
        merged.set(term, entry);
      }
    } catch (err) {
      summary.apiCalls++;
      const message = (err as Error).message;
      summary.domains!.push({ domain, fetched: 0, error: message });
      summary.errors.push(`${domain}: ${message}`);
    }
  };
  // A few domains at a time — keeps wall time short without bursting the API.
  for (let i = 0; i < domains.length; i += 3) {
    await Promise.all(domains.slice(i, i + 3).map(runDomain));
  }

  const collected: Collected[] = [...merged.values()].map(({ k, hits }) => {
    hits.sort((a, b) => a.position - b.position);
    return {
      k,
      cluster: COMPETITOR_CLUSTER,
      source: `competitor:${hits.slice(0, 3).map((h) => h.domain).join(',')}`,
      boost: 1 + 0.5 * (hits.length - 1), // several competitors rank for it → proven topic
    };
  });

  await saveCandidates(db, collected, { minVolume, maxDifficulty, maxInsert, brandRe }, summary);
  return summary;
}
