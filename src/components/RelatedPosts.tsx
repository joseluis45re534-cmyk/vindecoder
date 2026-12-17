import Link from 'next/link';
import { Newspaper } from 'lucide-react';
import { livePostLinks } from '@/lib/blog-posts';
import { POSTS_FOR_PAGE } from '@/lib/post-links';

/** Blog posts that go deeper into a page's subject (src/lib/post-links.ts). Shows nothing while none of them is live. */
export async function RelatedPosts({ path, className }: { path: string; className?: string }) {
  const posts = await livePostLinks(POSTS_FOR_PAGE[path] ?? []);
  if (posts.length === 0) return null;
  return (
    <section className={className}>
      <h2 className="text-2xl font-extrabold text-slate-900 mb-4">From our blog</h2>
      <ul className="grid sm:grid-cols-2 gap-3">
        {posts.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/blog/${p.slug}`}
              className="flex items-start gap-2.5 bg-white border border-slate-100 rounded-xl px-4 py-3 hover:border-blue-200 hover:shadow-sm transition-all text-slate-700"
            >
              <Newspaper className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="text-sm font-semibold">{p.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
