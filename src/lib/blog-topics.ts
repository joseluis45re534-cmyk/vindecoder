// The "All guides by topic" list on /blog. It puts every live post one click from the blog's first page: with twelve
// posts per page, older ones were up to eight pages deep, and search engines rarely follow a pager that far.
//
// A post is sorted by the words in its address, first match wins, so posts the automation adds find their place by
// themselves. What matches nothing stands under "More guides".

const TOPICS: readonly [title: string, slug: RegExp][] = [
  ['Motorcycles, trucks and trailers', /motorcycle|harley|yamaha|kawasaki|dirt-bike|\batv\b|polaris|can-am|trailer|\brv\b|freightliner|peterbilt|kenworth/],
  ['Theft and VIN fraud', /stolen|theft|cloning|etching|tampered|nicb|scam|safe-to-give-out|does-not-match/],
  ['Loans and liens', /lien|loan|owe-money|equity|legal-owner/],
  ['Mileage', /odometer|mileage/],
  ['Damage and total loss', /totaled|accident|frame-damage|repainted/],
  ['Title brands', /salvage|rebuilt|junk|brand|clean-title|washing|lemon|types-of-car-titles/],
  ['Title paperwork', /title|bill-of-sale/],
  ['Finding and reading a VIN', /\bvin\b|trim-level|matching-numbers|vehicle-history-report/],
  ['Buying a used car', /buy|used-car|inspection|doc-fee/],
];
const REST = 'More guides';

/** The topic a post stands under; undefined when its address matches none. */
export const topicOf = (slug: string): string | undefined => TOPICS.find(([, words]) => words.test(slug))?.[0];

/** The posts under their topics, the topic with the most posts first; within a topic in the order given. */
export function postsByTopic<T extends { slug: string }>(posts: readonly T[]): { title: string; posts: T[] }[] {
  const groups = [...TOPICS.map(([title]) => title), REST].map((title) => ({ title, posts: [] as T[] }));
  for (const p of posts) {
    const i = TOPICS.findIndex(([, slug]) => slug.test(p.slug));
    groups[i < 0 ? TOPICS.length : i].posts.push(p);
  }
  const rest = groups.pop()!;
  return [...groups.sort((a, b) => b.posts.length - a.posts.length), rest].filter((g) => g.posts.length);
}
