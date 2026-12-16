'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, Loader2, CheckCircle2, AlertTriangle, Copy } from 'lucide-react';
import { adminFetch } from '@/lib/admin-fetch';

interface GeneratedPost {
  title: string;
  slug: string;
  description: string;
  keyword: string;
  body: string;
  qualityScore: number;
  qualityNotes: string[];
  model?: string;
  /** Our stored cover (/blog-img/…); the two inline images are already in the body. */
  coverImage?: string | null;
  /** Why an illustration could not be drawn (missing binding, model error…). */
  imageNotes?: string[];
  words?: number;
  /** Picture briefs not drawn yet: they join the picture queue on save. */
  images?: unknown[];
}

// Illustrations the pipeline placed in the body: ![alt](/blog-img/…).
function inlineImages(body: string): { url: string; alt: string }[] {
  return [...body.matchAll(/!\[([^\]]*)\]\((\/blog-img\/[^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => ({ alt: m[1], url: m[2] }));
}

const SUGGESTED = [
  'how to check a salvage title',
  'used car inspection checklist',
  'what is a clean title',
  'how to spot odometer fraud',
  'buying a car with a rebuilt title',
];

export default function BlogStudio() {
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [post, setPost] = useState<GeneratedPost | null>(null);
  const [saving, setSaving] = useState<'review' | 'publish' | null>(null);
  const [saved, setSaved] = useState<{ slug: string; status: string } | null>(null);
  const router = useRouter();

  // Save the draft as a post: "in review" (publish later from the Posts table) or published now.
  const save = async (publish: boolean) => {
    if (!post) return;
    setSaving(publish ? 'publish' : 'review');
    setError('');
    try {
      const res = await adminFetch('/api/admin/blog/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...post, publish }),
      });
      const data = (await res.json().catch(() => ({}))) as { slug?: string; status?: string; error?: string };
      if (res.ok && data.slug) {
        setSaved({ slug: data.slug, status: data.status || '' });
        router.refresh();
      } else setError(data.error || 'Saving failed');
    } catch {
      setError('Network error');
    } finally {
      setSaving(null);
    }
  };

  const generate = async (kw: string) => {
    setLoading(true);
    setError('');
    setPost(null);
    setSaved(null);
    try {
      const res = await adminFetch('/api/admin/blog/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: kw }),
      });
      // A long request answers 200 before the work is done, so check `error` too.
      const data = (await res.json()) as { post?: GeneratedPost; error?: string };
      if (res.ok && data.post && !data.error) setPost(data.post);
      else setError(data.error || 'Generation failed');
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-1">
        <Sparkles className="w-5 h-5 text-violet-600" aria-hidden="true" />
        <h3 className="font-bold text-slate-900">Content studio</h3>
      </div>
      <p className="text-sm text-slate-500 mb-5">
        Enter a target keyword. The pipeline writes a sourced article of 4,000+ words (2 to 5 minutes) and runs the quality gate.
        Save the draft for review, or publish it once you&apos;ve read it.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (keyword.trim()) generate(keyword.trim());
        }}
        className="flex gap-2"
      >
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="e.g. how to check a salvage title"
          className="flex-1 px-4 py-2.5 rounded-xl border-2 border-slate-200 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-50 transition-all text-sm"
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !keyword.trim()}
          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-5 rounded-xl flex items-center gap-2 transition-colors"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Draft
        </button>
      </form>

      <div className="flex flex-wrap gap-2 mt-3">
        {SUGGESTED.map((s) => (
          <button
            key={s}
            onClick={() => {
              setKeyword(s);
              generate(s);
            }}
            disabled={loading}
            className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1 rounded-full transition-colors disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-5 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {post && (
        <div className="mt-6 border-t border-slate-100 pt-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  post.qualityScore >= 80
                    ? 'bg-emerald-50 text-emerald-700'
                    : post.qualityScore >= 60
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                Quality {post.qualityScore}/100
              </span>
              {post.words ? <span className="text-xs text-slate-500">{post.words.toLocaleString('en-US')} words</span> : null}
              <span className="text-xs text-slate-400 font-mono">/{post.slug}</span>
              {post.model && <span className="text-xs text-slate-400">Written by {post.model}</span>}
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(post.body)}
              className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> Copy markdown
            </button>
          </div>

          <h4 className="text-lg font-bold text-slate-900">{post.title}</h4>
          <p className="text-sm text-slate-500 mb-3">{post.description}</p>

          {post.qualityNotes.length > 0 && (
            <ul className="mb-4 space-y-1">
              {post.qualityNotes.map((n, i) => (
                <li key={i} className="text-xs text-slate-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" /> {n}
                </li>
              ))}
            </ul>
          )}

          {(() => {
            const pics = [
              ...(post.coverImage ? [{ url: post.coverImage, alt: 'Cover' }] : []),
              ...inlineImages(post.body),
            ];
            return (
              <div className="mb-4">
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  Images: {pics.length} of 3{pics.length ? ' (cover first)' : ''}
                </p>
                {pics.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {pics.map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={p.url}
                        src={p.url}
                        alt={p.alt}
                        title={p.alt}
                        className="w-full aspect-video object-cover rounded-lg bg-slate-100 border border-slate-100"
                      />
                    ))}
                  </div>
                )}
                {post.imageNotes?.map((n, i) => (
                  <p key={i} className="text-xs text-amber-700 mt-1.5 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" /> {n}
                  </p>
                ))}
              </div>
            );
          })()}

          <pre className="bg-slate-50 border border-slate-100 rounded-xl p-4 text-xs text-slate-700 whitespace-pre-wrap max-h-96 overflow-y-auto font-mono leading-relaxed">
            {post.body}
          </pre>
          {saved ? (
            <p className="text-sm text-emerald-700 mt-4">
              Saved as <strong>{saved.status === 'published' ? 'published' : 'in review'}</strong>
              {saved.status === 'published' ? (
                <>
                  {' '}—{' '}
                  <a href={`/blog/${saved.slug}`} target="_blank" rel="noreferrer" className="underline">
                    view post
                  </a>
                </>
              ) : (
                ' — publish it from the Posts table below when ready.'
              )}
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => save(false)}
                disabled={!!saving}
                className="text-sm font-semibold px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {saving === 'review' ? 'Saving…' : 'Save for review'}
              </button>
              <button
                type="button"
                onClick={() => save(true)}
                disabled={!!saving}
                className="text-sm font-semibold px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
              >
                {saving === 'publish' ? 'Publishing…' : 'Publish now'}
              </button>
              <span className="text-xs text-slate-400">Read it first — publishing marks it as reviewed by an editor.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
