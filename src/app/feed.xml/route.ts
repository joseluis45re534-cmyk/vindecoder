import { SITE_NAME, SITE_URL } from '@/lib/site';
import { FEED_PATH, FEED_TITLE } from '@/lib/seo';
import { listPublishedPosts } from '@/lib/blog-posts';

export const runtime = 'edge';

const MAX_POSTS = 50;
/** Text for XML: the five special characters escaped, control characters (not allowed there) dropped. */
const text = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

// /feed.xml: the newest posts as RSS 2.0, for feed readers and for search engines, which read feeds to find new posts.
export async function GET() {
  const { posts, ok } = await listPublishedPosts();
  if (!ok) {
    // An empty feed would say that every post is gone.
    return new Response('The feed is not available right now. Please try again later.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '600', 'cache-control': 'no-store' },
    });
  }
  const items = posts.slice(0, MAX_POSTS).map((p) => {
    const url = `${SITE_URL}/blog/${p.slug}`;
    return `    <item>
      <title>${text(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>
      <description>${text(p.description)}</description>
    </item>`;
  });
  const changed = posts.reduce((d, p) => (p.updatedAt > d ? p.updatedAt : d), '');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${text(FEED_TITLE)}</title>
    <link>${SITE_URL}/blog</link>
    <description>Guides to VIN checks, title brands, recalls and buying a used car in the United States, by ${text(SITE_NAME)}.</description>
    <language>en-us</language>
    <atom:link href="${SITE_URL}${FEED_PATH}" rel="self" type="application/rss+xml"/>${changed ? `\n    <lastBuildDate>${new Date(changed).toUTCString()}</lastBuildDate>` : ''}
${items.join('\n')}
  </channel>
</rss>
`;
  return new Response(body, {
    headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=3600, s-maxage=3600' },
  });
}
