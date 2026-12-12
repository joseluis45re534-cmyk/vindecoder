'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { ADMIN_SESSION_EVENT } from '@/lib/admin-fetch';

/**
 * Shown when an admin call answers 401: the 12-hour sign-in ran out while this
 * tab stayed open. Signing in again in a new tab keeps whatever is typed here;
 * the notice goes away with the next call that works.
 */
export default function AdminSessionNotice() {
  const [expired, setExpired] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onAnswer = (e: Event) => setExpired((e as CustomEvent<{ signedIn?: boolean }>).detail?.signedIn === false);
    window.addEventListener(ADMIN_SESSION_EVENT, onAnswer);
    return () => window.removeEventListener(ADMIN_SESSION_EVENT, onAnswer);
  }, []);

  if (!expired) return null;
  return (
    <div
      role="alert"
      className="sticky top-16 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3 text-sm text-amber-900"
    >
      <p className="flex-1 min-w-[16rem]">
        <strong>Your admin sign-in has expired</strong> (it lasts 12 hours), so nothing on this page can be saved right now. Sign in
        again in a new tab, then come back and repeat what you were doing. What you typed on this page is kept.
      </p>
      <a
        href={`/admin/login?next=${encodeURIComponent(pathname || '/admin')}`}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold px-4 py-2 rounded-xl"
      >
        <LogIn className="w-4 h-4" aria-hidden="true" /> Sign in again
      </a>
    </div>
  );
}
