'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, Loader2 } from 'lucide-react';
import { adminFetch } from '@/lib/admin-fetch';

/** Puts every waiting draft that passed the quality gate on the publishing calendar, oldest first. */
export default function ScheduleAll({ ids, minQuality, perDay }: { ids: string[]; minQuality: number; perDay: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!ids.length) return null;

  const run = async () => {
    const ok = window.confirm(
      `Put ${ids.length} draft${ids.length === 1 ? '' : 's'} on the calendar, ${perDay} a day? They go live by themselves. ` +
        'They are not marked as reviewed: open a post and tick "I have read this article" for that.',
    );
    if (!ok) return;
    setBusy(true);
    setError('');
    try {
      for (let i = 0; i < ids.length; i += 200) {
        const res = await adminFetch('/api/admin/blog/posts', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'schedule', ids: ids.slice(i, i + 200) }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok || data.error) throw new Error(data.error || 'Failed');
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-lg disabled:opacity-50"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarClock className="w-3.5 h-3.5" />}
        Schedule all {ids.length} scoring {minQuality}+
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
