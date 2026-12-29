'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Cookie } from 'lucide-react';
import { googleTagOn, gtagCommand, onGoogleTagChange } from '@/lib/track';

// Cookie-consent gate for the Google tag (Consent Mode v2). Google defaults to
// DENIED (see GoogleAnalytics.tsx); this banner lets the visitor grant/deny and
// stores the choice for a year. Only shown while a Google tag is set in the admin
// panel, and never on the admin panel. First-party, cookieless analytics keep running.
const COOKIE = 'cvl_consent';

type Choice = 'granted' | 'denied';

function readConsent(): Choice | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(/(?:^|; )cvl_consent=(granted|denied)/);
  return m ? (m[1] as Choice) : null;
}

function persist(v: Choice) {
  const oneYear = 60 * 60 * 24 * 365;
  document.cookie = `${COOKIE}=${v}; path=/; max-age=${oneYear}; SameSite=Lax`;
  // An affiliate's link may have set one on arrival (src/lib/affiliates.ts).
  if (v === 'denied') document.cookie = 'cvl_ref=; path=/; max-age=0; SameSite=Lax';
}

export default function ConsentBanner() {
  const pathname = usePathname();
  const [tagOn, setTagOn] = useState(false);
  const [show, setShow] = useState(false);

  // Whether a tag is set is known only after GoogleAnalytics.tsx asked the server.
  useEffect(() => {
    setTagOn(googleTagOn());
    return onGoogleTagChange(() => setTagOn(googleTagOn()));
  }, []);

  useEffect(() => {
    if (!tagOn || pathname?.startsWith('/admin')) { setShow(false); return; } // nothing to consent to
    setShow(readConsent() === null);
  }, [pathname, tagOn]);

  const choose = (v: Choice) => {
    persist(v);
    gtagCommand('consent', 'update', {
      ad_storage: v,
      ad_user_data: v,
      ad_personalization: v,
      analytics_storage: v,
    });
    setShow(false);
  };

  if (!show) return null;

  // Right under the header, and small: the VIN field, the email question and the phone's pay bar are
  // in the lower half of the screen, and a banner lying on them costs sales (25 Dec 2026). The strip
  // beside the card lets clicks through, and the open phone menu (z-50) lies above it.
  return (
    <div className="fixed inset-x-0 top-16 z-30 p-2 sm:p-3 pointer-events-none" role="dialog" aria-label="Cookie consent" aria-live="polite">
      <div className="pointer-events-auto mx-auto max-w-3xl bg-white border border-slate-200 shadow-xl shadow-slate-900/10 rounded-2xl p-3 sm:pl-4 flex items-center gap-3 sm:gap-4">
        <Cookie className="hidden sm:block w-5 h-5 shrink-0 text-blue-600" aria-hidden="true" />
        <p className="text-xs sm:text-sm text-slate-600 leading-snug flex-1">
          We use Google analytics and advertising cookies to measure visits and our ads. The site works either way.{' '}
          <Link href="/cookies" className="font-semibold text-primary underline sm:no-underline hover:underline">Cookie policy</Link>
        </p>
        <div className="flex flex-col-reverse sm:flex-row gap-1.5 sm:gap-2 shrink-0 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => choose('denied')}
            className="font-semibold text-slate-600 hover:text-slate-900 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => choose('granted')}
            className="font-bold text-white bg-primary hover:brightness-110 px-4 py-2 rounded-xl"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
