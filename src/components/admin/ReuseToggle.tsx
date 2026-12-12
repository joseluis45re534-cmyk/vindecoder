'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '@/lib/admin-fetch';

/** Lets an admin keep a picture out of future posts, or allow it again. */
export default function ReuseToggle({ file, reusable }: { file: string; reusable: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await adminFetch('/api/admin/blog/images', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file, reusable: !reusable }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setError(data.error || 'Failed');
      else router.refresh();
    } catch {
      setError('Network error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={`font-semibold disabled:opacity-50 ${error ? 'text-red-600' : 'text-blue-600 hover:text-blue-700'}`}
    >
      {error || (busy ? 'Saving…' : reusable ? "Don't reuse" : 'Allow reuse')}
    </button>
  );
}
