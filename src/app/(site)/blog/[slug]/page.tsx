import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ShieldCheck, Search, Calculator } from 'lucide-react';
import JsonLd from '@/components/JsonLd';
import { getPublishedPost, listPublishedPosts, relatedPosts, type BlogPost } from '@/lib/blog-posts';
import { blogRedirect } from '@/lib/retired-blog-slugs';
import { faqItems, linkLivePosts, renderMarkdown } from '@/lib/markdown';
import { FAQ_HEADING } from '@/lib/article-quality';
import { blogPostingLd, breadcrumbLd, faqPageLd } from '@/lib/structured-data';
import { pageMetadata } from '@/lib/seo';
import { CHECK_PAGES } from '@/lib/checks';
import { SITE_URL } from '@/lib/site';
import { IMAGE_HEIGHT, IMAGE_WIDTH } from '@/lib/blog-images';

// Schema.org and social cards need an absolute image URL.
const absolute = (u: string | null) => (u && u.startsWith('/') ? `${SITE_URL}${u}` : u);

export const runtime = 'edge';
export const dynamic = 'force-dynamic'; // always fresh: edits and unpublishing show immediately

// Topic -> check page, for the "Check a VIN for..." block under every post
// (internal links from the blog into the money pages).
const CHECK_TOPICS: [RegExp, string][] = [
  [/salvage|total|rebuilt|junk|auction/i, 'salvage-check'],
  [/flood|water/i, 'flood-damage-check'],
  [/odometer|mileage/i, 'odometer-check'],
  [/lien|loan|financ/i, 'lien-check'],
  [/stolen|theft/i, 'stolen-vehicle-check'],
  [/recall/i, 'recalls'],
  [/accident|crash|damage/i, 'accident-check'],
  [/decod|wmi|vin-number/i, 'vin-decoder'],
];

function checksFor(text: string) {
  const picked = CHECK_TOPICS.filter(([re]) => re.test(text)).map(([, slug]) => slug);
  // Always offer the core checks so every post links into the cluster.
  for (const core of ['salvage-check', 'odometer-check', 'stolen-vehicle-check', 'vin-decoder']) {
    if (picked.length >= 4) break;
    if (!picked.includes(core)) picked.push(core);
  }
  return picked.slice(0, 4).map((slug) => CHECK_PAGES.find((c) => c.slug === slug)).filter((c): c is NonNullable<typeof c> => Boolean(c));
}

const TOOLS = [
  { href: '/auto-loan-calculator', label: 'Auto loan calculator' },
  { href: '/depreciation-calculator', label: 'Depreciation calculator' },
  { href: '/lease-calculator', label: 'Lease calculator' },
];

// Our own post first; if there is none, an old URL from the retired blog feed
// (or a post we folded into another page) 308s to the page that answers it.
// Throws only if D1 is unreachable.
async function resolve(slug: string): Promise<BlogPost | null> {
  let post: BlogPost | null;
  try {
    post = await getPublishedPost(slug);
  } catch (err) {
    // Database unreachable: old URLs still redirect; anything else surfaces the error.
    const moved = blogRedirect(slug);
    if (moved) permanentRedirect(moved);
    throw err;
  }
  const moved = post ? undefined : blogRedirect(slug);
  if (moved) permanentRedirect(moved);
  return post;
}

// next/navigation's redirects throw a control-flow error that must propagate.
function isRedirectError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'digest' in err &&
    String((err as { digest?: unknown }).digest).startsWith('NEXT_REDIRECT')
  );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  let p: BlogPost | null;
  try {
    p = await resolve(slug);
  } catch (err) {
    if (isRedirectError(err)) throw err;
    return { title: 'Guide', robots: { index: false, follow: true } };
  }
  if (!p) return { title: 'Not found', robots: { index: false, follow: false } };
  return pageMetadata({
    title: p.title,
    description: p.description,
    path: `/blog/${p.slug}`,
    type: 'article',
    ogAlt: p.title,
    image: p.coverImage ? { url: p.coverImage, width: IMAGE_WIDTH, height: IMAGE_HEIGHT } : null,
  });
}

function fmtDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let a: BlogPost | null;
  try {
    a = await resolve(slug);
  } catch (err) {
    if (isRedirectError(err)) throw err;
    console.error('[blog] post fetch failed:', (err as Error).message);
    return (
      <main className="min-h-screen bg-white">
        <div className="max-w-3xl mx-auto px-4 py-24 text-center">
          <h1 className="text-2xl font-bold text-slate-900">This guide is temporarily unavailable</h1>
          <p className="mt-3 text-slate-500">Please try again in a moment.</p>
          <Link href="/blog" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700">
            <ArrowLeft className="w-4 h-4" /> All guides
          </Link>
        </div>
      </main>
    );
  }
  if (!a) notFound();

  const { posts: live } = await listPublishedPosts();
  const liveSlugs = new Set(live.map((p) => p.slug));
  const { html, headings } = renderMarkdown(linkLivePosts(a.body, (s) => liveSlugs.has(s) || Boolean(blogRedirect(s))));
  // A long article lists its main sections only: every ### would bury them.
  const sections = headings.filter((h) => h.level === 2);
  const contents = sections.length >= 5 ? sections : headings;
  const faq = faqItems(a.body, FAQ_HEADING);
  const related = relatedPosts(a, live);
  const updated = a.updatedAt.slice(0, 10) !== a.publishedAt.slice(0, 10);

  return (
    <main className="min-h-screen bg-white">
      <JsonLd
        data={[
          blogPostingLd({
            slug: a.slug,
            title: a.title,
            description: a.description,
            publishedAt: a.publishedAt,
            updatedAt: a.updatedAt,
            image: absolute(a.coverImage),
            keyword: a.keyword,
          }),
          ...(faq.length ? [faqPageLd(faq)] : []),
          breadcrumbLd([
            { name: 'Home', url: SITE_URL },
            { name: 'Blog', url: `${SITE_URL}/blog` },
            { name: a.title, url: `${SITE_URL}/blog/${a.slug}` },
          ]),
        ]}
      />

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex items-center gap-1.5 text-sm text-slate-500">
            <li><Link href="/" className="hover:text-slate-900">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href="/blog" className="hover:text-slate-900">Blog</Link></li>
            <li aria-hidden="true">/</li>
            <li className="text-slate-700 font-medium truncate max-w-[200px] sm:max-w-none">{a.title}</li>
          </ol>
        </nav>

        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400 mb-4">
          <time dateTime={a.publishedAt}>{fmtDate(a.publishedAt)}</time>
          {updated && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Updated <time dateTime={a.updatedAt}>{fmtDate(a.updatedAt)}</time>
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{a.readingMinutes} min read</span>
        </div>

        {/* The body carries no H1 — render the title exactly once, here. */}
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-4">{a.title}</h1>
        <p className="text-sm text-slate-500 mb-8">
          By the {a.author}
          {a.aiAssisted
            ? a.reviewedBy
              ? ', drafted with AI assistance and reviewed by our editors.'
              : ', drafted with AI assistance.'
            : '.'}
        </p>

        {a.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={a.coverImage}
            alt={a.title}
            width={IMAGE_WIDTH}
            height={IMAGE_HEIGHT}
            fetchPriority="high"
            className="w-full rounded-2xl mb-10 aspect-[16/9] object-cover bg-slate-100"
          />
        )}

        {contents.length > 1 && (
          <nav aria-label="On this page" className="mb-10 rounded-2xl border border-slate-100 bg-slate-50 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400 mb-3">On this page</p>
            <ul className={`space-y-1.5 ${contents.length > 7 ? 'sm:columns-2 sm:gap-8' : ''}`}>
              {contents.map((h) => (
                <li key={h.id} className="break-inside-avoid" style={{ paddingLeft: `${Math.max(0, h.level - 2) * 14}px` }}>
                  <a href={`#${h.id}`} className="text-sm text-slate-600 hover:text-blue-600">{h.text}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {/* Safe HTML from our Markdown renderer (everything escaped; see src/lib/markdown.ts). */}
        <div className="prose-content" dangerouslySetInnerHTML={{ __html: html }} />

        {/* Conversion CTA */}
        <div className="mt-12 bg-gradient-to-br from-blue-700 to-blue-900 rounded-2xl p-8 text-center">
          <ShieldCheck className="w-8 h-8 text-blue-200 mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-2xl font-extrabold text-white mb-2">Run the VIN before you buy</h2>
          <p className="text-blue-100 mb-6">Title brands, theft, liens, and odometer history — with a free vehicle preview first.</p>
          <Link href="/#vin-search" className="inline-flex bg-white text-blue-700 font-bold px-7 py-3 rounded-full hover:scale-105 transition-transform">
            Check a VIN now
          </Link>
        </div>

        {/* Related VIN checks + buying tools — internal links into the money pages. */}
        <section className="mt-12" aria-label="Related VIN checks">
          <h2 className="text-xl font-extrabold text-slate-900 mb-4">Check a VIN for…</h2>
          <div className="flex flex-wrap gap-2.5">
            {checksFor(`${a.slug} ${a.title}`).map((c) => (
              <Link key={c.slug} href={`/${c.slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium bg-slate-50 border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-700 px-4 py-2 rounded-full transition-colors">
                <Search className="w-3.5 h-3.5" aria-hidden="true" /> {c.name}
              </Link>
            ))}
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-8 mb-4">Car-buying tools</h2>
          <div className="flex flex-wrap gap-2.5">
            {TOOLS.map((t) => (
              <Link key={t.href} href={t.href} className="inline-flex items-center gap-1.5 text-sm font-medium bg-slate-50 border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-700 px-4 py-2 rounded-full transition-colors">
                <Calculator className="w-3.5 h-3.5" aria-hidden="true" /> {t.label}
              </Link>
            ))}
            <Link href="/how-to" className="inline-flex items-center gap-1.5 text-sm font-medium bg-slate-50 border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-700 px-4 py-2 rounded-full transition-colors">
              Step-by-step how-to guides
            </Link>
          </div>
        </section>

        {/* Read next — our other published posts. */}
        {related.length > 0 && (
          <section className="mt-12" aria-label="Read next">
            <h2 className="text-xl font-extrabold text-slate-900 mb-5">Read next</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {related.map((r) => (
                <Link
                  key={r.slug}
                  href={`/blog/${r.slug}`}
                  className="block rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all bg-white p-4"
                >
                  <p className="text-sm font-bold text-slate-900 leading-snug line-clamp-3">{r.title}</p>
                  <p className="mt-2 text-xs text-slate-500 line-clamp-2">{r.description}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </main>
  );
}
