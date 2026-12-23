import { requireAdminPage } from '@/lib/admin-page';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { ArrowLeft } from 'lucide-react';
import { getEnv } from '@/lib/cf';
import { getDb } from '@/db';
import { posts } from '@/db/schema';
import { getBlogSchedule } from '@/lib/settings';
import { renderMarkdown } from '@/lib/markdown';
import { scoreQuality } from '@/lib/article-quality';
import { isBlogImageUrl } from '@/lib/blog-images';
import PostEditor from '@/components/admin/PostEditor';

export const runtime = 'edge';

// Read a post the way visitors will see it, and correct it before (or after) it
// goes live.
export default async function AdminPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const env = await getEnv();
  if (!env.DB) notFound();
  const db = getDb(env as { DB: D1Database });
  const [[post], sched] = await Promise.all([db.select().from(posts).where(eq(posts.id, id)).limit(1), getBlogSchedule(env)]);
  if (!post) notFound();

  const { html } = renderMarkdown(post.body);
  const quality = scoreQuality(post.body, post.keyword || post.title);
  const at = new Date(post.published_at || '');
  const scheduled = post.status === 'published' && at.getTime() > Date.now();
  const state =
    post.status !== 'published'
      ? 'In review'
      : scheduled
        ? `Goes live ${at.toLocaleString('en-US', { timeZone: sched.timezone, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
        : 'Live';

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700">
          <ArrowLeft className="w-4 h-4" /> All posts
        </Link>
        <p className="mt-3 text-sm text-slate-500">
          {state} · {quality.words.toLocaleString('en-US')} words · Quality {quality.score}/100
          {post.reviewed_by ? ' · Reviewed by an editor' : ''}
          {state === 'Live' && (
            <>
              {' · '}
              <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                View on the site
              </a>
            </>
          )}
        </p>
        {quality.score < 100 && (
          <ul className="mt-2 space-y-1 text-xs text-amber-800">
            {quality.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </div>

      <PostEditor
        id={post.id}
        title={post.title}
        description={post.description || ''}
        body={post.body}
        reviewed={Boolean(post.reviewed_by)}
      />

      <article className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-10">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-6">{post.title}</h1>
          {post.cover_image && isBlogImageUrl(post.cover_image) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.cover_image} alt="" className="w-full rounded-2xl mb-10 aspect-[16/9] object-cover bg-slate-100" />
          )}
          {/* Safe HTML from our Markdown renderer (everything escaped; see src/lib/markdown.ts). */}
          <div className="prose-content" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      </article>
    </div>
  );
}
