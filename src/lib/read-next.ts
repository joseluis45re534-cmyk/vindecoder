// "Read next" under an article: the posts that belong to it.
//
// Two posts belong together when the same page of ours lists both (post-links.ts), when they stand under the same topic
// on /blog (blog-topics.ts) and when their titles share words, a rare word more than a common one. Until January 2027
// only the words counted and the newest posts filled the gaps: the article about inspections recommended a snowmobile
// decoder, and the newest posts collected the links that the others needed to be found.

import { topicOf } from '@/lib/blog-topics';
import { KEY_POSTS } from '@/lib/key-guides';
import { POSTS_FOR_PAGE } from '@/lib/post-links';

export interface NamedPost {
  slug: string;
  title: string;
  keyword: string | null;
}

const COMMON = new Set(
  // The second line: how our titles end, whatever they are about ("What It Means and What to Do Next").
  'the and for with from that this what when where which who how can you your its are was not car cars vehicle used buy buying check get does guide every before after one'
    .concat(' it do is in to means mean next step steps sign signs risk risks safe safely way ways need tell key results limits').split(' '),
);

const wordsOf = (p: NamedPost) =>
  new Set(
    `${p.keyword ?? ''} ${p.title}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !COMMON.has(w))
      .map((w) => w.replace(/s$/, '')),
  );

/** Pages that list posts of every kind: standing on one of them says nothing about what belongs together. */
const MIXED = new Set(['/how-to', '/vin-check', '/problems', '/glossary', '/compare', '/worst-cars-to-buy']);
const LISTS = Object.entries(POSTS_FOR_PAGE).filter(([path]) => !MIXED.has(path)).map(([, slugs]) => new Set(slugs));

/**
 * The posts to read after this one. Most are its best matches. The last two come next to it under its topic, in the
 * order of their addresses: so every post is recommended by at least two others, however few words it shares.
 */
export function readNext<T extends NamedPost>(post: NamedPost, all: readonly T[], max = 6): T[] {
  const others = all.filter((p) => p.slug !== post.slug);
  const words = new Map(all.map((p) => [p.slug, wordsOf(p)]));
  const uses = new Map<string, number>();
  for (const set of words.values()) for (const w of set) uses.set(w, (uses.get(w) ?? 0) + 1);

  const mine = wordsOf(post);
  const topic = topicOf(post.slug);
  const lists = LISTS.filter((l) => l.has(post.slug));
  const score = (p: T): number => {
    const shared = [...(words.get(p.slug) ?? [])].filter((w) => mine.has(w));
    return (
      lists.filter((l) => l.has(p.slug)).length * 2 +
      (topic && topicOf(p.slug) === topic ? 1.5 : 0) +
      shared.reduce((sum, w) => sum + 1 / Math.sqrt(uses.get(w) ?? 1), 0) * 2 +
      (KEY_POSTS.has(p.slug) ? 0.1 : 0)
    );
  };
  // From this post onwards, back to the start after the last one.
  const inTurn = others.sort((a, b) => Number(a.slug < post.slug) - Number(b.slug < post.slug) || (a.slug < b.slug ? -1 : 1));
  const ranked = inTurn.map((p) => ({ p, score: score(p) })).sort((a, b) => b.score - a.score).map((x) => x.p);

  const best = ranked.slice(0, max - 2);
  const neighbours = inTurn.filter((p) => topic && topicOf(p.slug) === topic && !best.includes(p)).slice(0, 2);
  return [...new Set([...best, ...neighbours, ...ranked])].slice(0, max);
}
