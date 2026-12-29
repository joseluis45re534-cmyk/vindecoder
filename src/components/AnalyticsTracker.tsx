'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { track } from '@/lib/track';

// Fires a `pageview` on every route change (App Router client navigation
// included). Excludes the admin panel — those aren't visitor pageviews.
export default function AnalyticsTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin')) return;
    track('pageview');
  }, [pathname]);

  // An affiliate's link (?ref=<code>&sub=<campaign>) can lead to any page: src/lib/affiliates.ts.
  useEffect(() => {
    const link = new URLSearchParams(window.location.search);
    const code = link.get('ref');
    if (!code) return;
    void fetch('/api/ref', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, sub: link.get('sub') }),
      keepalive: true,
    }).catch(() => {});
  }, []);
  return null;
}
