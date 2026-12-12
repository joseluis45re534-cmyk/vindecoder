'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '@/lib/admin-fetch';

type Action = 'publish' | 'schedule' | 'unpublish' | 'delete' | 'images';

const BUSY: Partial<Record<Action, string>> = { images: 'Working…' };

/** Per-row editorial buttons for /admin/blog. */
export default function PostActions({
  id,
  slug,
  state,
  live,
  pictures,
  briefs,
}: {
  id: string;
  slug: string;
  state: 'review' | 'scheduled' | 'live';
  /** False on demo data (no database). */
  live: boolean;
  pictures: number;
  /** Pictures still waiting in the queue. */
  briefs: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  if (!live) return <span className="text-xs text-slate-400">Demo</span>;

  const redo = pictures > 0 && briefs === 0;

  const run = async (action: Action) => {
    if (action === 'delete' && !window.confirm('Delete this post permanently? This cannot be undone.')) return;
    if (action === 'publish' && !window.confirm('Publish this post now? It will be marked as reviewed by an editor.')) return;
    if (
      action === 'images' &&
      !window.confirm(
        redo
          ? 'Replace the pictures in this post with a new set? The current ones stay in storage but are not offered to other posts.'
          : `Add the missing pictures to this post now? New ones are drawn outside the daily picture budget.`,
      )
    )
      return;
    setBusy(action);
    setError('');
    setNote('');
    try {
      const res = await adminFetch('/api/admin/blog/posts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, ...(action === 'images' && redo ? { replace: true } : {}) }),
      });
      const data = (await res.json().catch(() => ({ error: 'No answer. Reload the page to see whether it worked.' }))) as {
        error?: string;
        images?: number;
        imagesReused?: number;
        imageErrors?: string[];
        slots?: { at: string }[];
      };
      if (!res.ok || data.error) setError(data.error || 'Failed');
      else {
        if (action === 'images') {
          const failed = data.imageErrors?.length ? ` ${data.imageErrors.length} failed: ${data.imageErrors[0]}` : '';
          const reused = data.imagesReused ? ` (${data.imagesReused} from the library)` : '';
          setNote(`Added ${data.images ?? 0} picture${data.images === 1 ? '' : 's'}${reused}.${failed}`);
        }
        if (action === 'schedule' && data.slots?.[0]) setNote(`Goes live ${new Date(data.slots[0].at).toLocaleString()}`);
        router.refresh();
      }
    } catch {
      setError('Network error');
    } finally {
      setBusy(null);
    }
  };

  const btn = 'text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors disabled:opacity-50 whitespace-nowrap';
  const button = (action: Action, label: string, color: string, title?: string) => (
    <button type="button" disabled={!!busy} onClick={() => run(action)} title={title} className={`${btn} ${color}`}>
      {busy === action ? BUSY[action] || '…' : label}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {state === 'live' && (
        <a href={`/blog/${slug}`} target="_blank" rel="noreferrer" className={`${btn} border-slate-200 text-slate-600 hover:bg-slate-50`}>
          View
        </a>
      )}
      <a href={`/admin/blog/${id}`} className={`${btn} border-slate-200 text-slate-600 hover:bg-slate-50`}>
        {state === 'live' ? 'Edit' : 'Read & edit'}
      </a>
      {state === 'review' && button('schedule', 'Schedule', 'border-violet-200 text-violet-700 hover:bg-violet-50', 'Give it the next free publishing time')}
      {state !== 'live' && button('publish', 'Publish now', 'border-emerald-200 text-emerald-700 hover:bg-emerald-50')}
      {state === 'live' && button('unpublish', 'Unpublish', 'border-amber-200 text-amber-700 hover:bg-amber-50')}
      {state === 'scheduled' && button('unpublish', 'Unschedule', 'border-amber-200 text-amber-700 hover:bg-amber-50', 'Back to "in review"')}
      {button('images', redo ? 'Redo pictures' : 'Add pictures', 'border-blue-200 text-blue-700 hover:bg-blue-50', 'Takes a minute or two')}
      {button('delete', 'Delete', 'border-red-200 text-red-600 hover:bg-red-50')}
      {error && <span className="text-xs text-red-600">{error}</span>}
      {note && <span className="text-xs text-emerald-700">{note}</span>}
    </div>
  );
}
