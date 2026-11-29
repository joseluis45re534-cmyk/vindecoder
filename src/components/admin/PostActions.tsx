'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type Action = 'publish' | 'unpublish' | 'delete';

/** Per-row editorial buttons for /admin/blog. */
export default function PostActions({ id, slug, status, live }: { id: string; slug: string; status: string; live: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState('');

  if (!live) return <span className="text-xs text-slate-400">Demo</span>;

  const run = async (action: Action) => {
    if (action === 'delete' && !window.confirm('Delete this post permanently? This cannot be undone.')) return;
    setBusy(action);
    setError('');
    try {
      const res = await fetch('/api/admin/blog/posts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setError(data.error || 'Failed');
      else router.refresh();
    } catch {
      setError('Network error');
    } finally {
      setBusy(null);
    }
  };

  const btn = 'text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors disabled:opacity-50';
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status === 'published' ? (
        <>
          <a href={`/blog/${slug}`} target="_blank" rel="noreferrer" className={`${btn} border-slate-200 text-slate-600 hover:bg-slate-50`}>
            View
          </a>
          <button type="button" disabled={!!busy} onClick={() => run('unpublish')} className={`${btn} border-amber-200 text-amber-700 hover:bg-amber-50`}>
            {busy === 'unpublish' ? '…' : 'Unpublish'}
          </button>
        </>
      ) : (
        <button type="button" disabled={!!busy} onClick={() => run('publish')} className={`${btn} border-emerald-200 text-emerald-700 hover:bg-emerald-50`}>
          {busy === 'publish' ? '…' : 'Publish'}
        </button>
      )}
      <button type="button" disabled={!!busy} onClick={() => run('delete')} className={`${btn} border-red-200 text-red-600 hover:bg-red-50`}>
        {busy === 'delete' ? '…' : 'Delete'}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
