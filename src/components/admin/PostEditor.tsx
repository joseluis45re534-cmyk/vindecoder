'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save } from 'lucide-react';
import { adminFetch } from '@/lib/admin-fetch';

/** Edit one post's title, description and Markdown. Saving re-runs the quality gate. */
export default function PostEditor(props: { id: string; title: string; description: string; body: string; reviewed: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState(props.title);
  const [description, setDescription] = useState(props.description);
  const [body, setBody] = useState(props.body);
  const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const changed = title !== props.title || description !== props.description || body !== props.body;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await adminFetch('/api/admin/blog/posts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        // Only what changed: pictures may have been added to the text meanwhile.
        body: JSON.stringify({
          id: props.id,
          action: 'edit',
          ...(title !== props.title ? { title } : {}),
          ...(description !== props.description ? { description } : {}),
          ...(body !== props.body ? { body } : {}),
          ...(read ? { reviewed: true } : {}),
        }),
      });
      const d = (await res.json().catch(() => ({}))) as { error?: string; qualityScore?: number; words?: number };
      if (!res.ok || d.error) setMsg({ ok: false, text: d.error || 'Could not save.' });
      else {
        setMsg({ ok: true, text: `Saved. ${d.words?.toLocaleString('en-US')} words, quality ${d.qualityScore}/100.` });
        setRead(false);
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: 'Network error: nothing was saved.' });
    } finally {
      setBusy(false);
    }
  };

  const input =
    'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400';
  return (
    <details className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <summary className="cursor-pointer font-bold text-slate-900">Edit or mark as reviewed</summary>
      <div className="mt-5 space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Meta description ({description.length}/160)</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Article (Markdown)</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={28} className={`${input} font-mono text-xs leading-relaxed`} />
        </label>
        {!props.reviewed && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} className="h-4 w-4 accent-blue-600" />
            I have read this article and checked its facts (the post will say it was reviewed by our editors)
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={busy || (!changed && !read)}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-xl"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
          </button>
          {msg && <span className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</span>}
        </div>
      </div>
    </details>
  );
}
