'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { TAG_ID_SHAPE } from '@/lib/google-tag';
import { googleTagReady, gtagCommand, safePageLocation } from '@/lib/track';

// Loads the Google tag set in the admin panel (Settings → Google tag). Pages are built
// ahead of time, so the browser asks /api/google-tag for the tag IDs: no build-time env
// var, and no redeploy to change them. gtag.js with gtag('config') is the supported way to
// load a G-, GT- or AW- ID (see src/lib/google-tag.ts). Commands sent before the answer
// wait in track.ts and follow the consent default and config lines in order.
//
// Google sees only safePageLocation(): the config line sets it for the first page and
// every event on it (Google's scroll and form events included), and each event we send
// carries its own. Google Analytics' "Page changes based on browser history events" option
// must stay off: its page views read the real address (the VIN) and send the previous one
// as referrer, query string and all (tested Dec 2026), and nothing here can change that.

function start(ids: string[]) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js reads each call's `arguments` object, so this can't take a rest parameter.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };
  // Consent Mode v2: everything denied until the visitor accepts in the cookie banner; a
  // stored 'granted' choice is honored, so returning visitors aren't asked again.
  const choice = /(?:^|; )cvl_consent=granted(?:;|$)/.test(document.cookie) ? 'granted' : 'denied';
  window.gtag('consent', 'default', {
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: choice,
    analytics_storage: choice,
    wait_for_update: 500,
  });
  window.gtag('js', new Date());
  const page_location = safePageLocation();
  for (const id of ids) window.gtag('config', id, { page_location });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`;
  document.head.appendChild(script);
}

export default function GoogleAnalytics() {
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (window.location.pathname.startsWith('/admin')) {
      googleTagReady(false); // the admin panel isn't measured
      return;
    }
    let cancelled = false;
    fetch('/api/google-tag')
      .then((res) => (res.ok ? (res.json() as Promise<{ ids?: unknown }>) : { ids: [] }))
      .then((d) => {
        if (cancelled) return;
        const ids = Array.isArray(d.ids)
          ? d.ids.filter((x): x is string => typeof x === 'string' && TAG_ID_SHAPE.test(x)).slice(0, 3)
          : [];
        if (ids.length > 0) start(ids);
        googleTagReady(ids.length > 0);
      })
      .catch(() => {
        if (!cancelled) googleTagReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // App Router navigations don't reload the page, so the config line covers only the
  // first page; each later page gets its own page_view.
  useEffect(() => {
    const previous = lastPath.current;
    lastPath.current = pathname;
    if (previous === null || previous === pathname || pathname.startsWith('/admin')) return;
    gtagCommand('event', 'page_view', { page_location: safePageLocation(pathname), page_title: document.title });
  }, [pathname]);

  return null;
}
