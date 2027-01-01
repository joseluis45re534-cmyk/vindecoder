import type { Metadata } from 'next';
import { SITE_URL, SITE_NAME } from '@/lib/site';

// Page-level metadata builder. Next.js merges `openGraph`/`twitter` SHALLOWLY:
// a page that sets openGraph without `images` (or inherits the root layout's
// homepage og:title/og:url) ships the wrong preview. Every public page should
// build its metadata here so title, canonical, OG and Twitter stay in lockstep.

export const OG_IMAGE = { url: '/opengraph-image.png', width: 1200, height: 630 } as const;

/** The blog as RSS (src/app/feed.xml/route.ts). */
export const FEED_PATH = '/feed.xml';
export const FEED_TITLE = `${SITE_NAME} Blog`;

export function pageMetadata(opts: {
  /** Page title WITHOUT the brand — the root template appends " | CarVinLookup". */
  title: string;
  /** ~140–160 chars. */
  description: string;
  /** Canonical path, e.g. '/pricing'. */
  path: string;
  /** Set when `title` already names the brand (e.g. "CarVinLookup vs. Carfax"). */
  absoluteTitle?: boolean;
  ogAlt?: string;
  /** A page-specific social image (e.g. a blog post's cover); defaults to the site card. */
  image?: { url: string; width: number; height: number } | null;
  type?: 'website' | 'article';
  robots?: Metadata['robots'];
  /** The blog and its posts: name the feed in <head>, where feed readers look for it. */
  feed?: boolean;
}): Metadata {
  const { title, description, path, ogAlt, type = 'website', robots } = opts;
  const og = opts.image || OG_IMAGE;
  // Google truncates titles past ~60 chars; rather than cut the page's own
  // words, drop the " | CarVinLookup" suffix when it would push past that.
  const absoluteTitle = opts.absoluteTitle || `${title} | ${SITE_NAME}`.length > 60;
  const fullTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  const url = path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path, ...(opts.feed ? { types: { 'application/rss+xml': [{ url: FEED_PATH, title: FEED_TITLE }] } } : {}) },
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: 'en_US',
      title: fullTitle,
      description,
      url,
      images: [{ ...og, alt: ogAlt ?? title }],
    },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [og.url] },
    ...(robots ? { robots } : {}),
  };
}

/** Thin/templated tiers we keep live for users but out of Google's index
 *  until the domain has the authority to support them (see CLAUDE.md). */
export const NOINDEX_FOLLOW: Metadata['robots'] = { index: false, follow: true };
