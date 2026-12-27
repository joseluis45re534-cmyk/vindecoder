'use client';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

// Fire-and-forget analytics. track() posts to /api/track (the first-party events table)
// AND sends the Google tag event; gaEvent() sends only the Google event. Never throws,
// never blocks; `keepalive` lets the beacon survive a navigation (e.g. a redirect to
// Stripe right after checkout_started).
export type TrackEvent = 'pageview' | 'vin_search' | 'checkout_started' | 'purchase';

// Our funnel names → Google event names. begin_checkout and purchase are Google's own
// ecommerce events, which Google Ads can import as conversions. `pageview` is handled by
// GoogleAnalytics.tsx, not forwarded here.
const GA_EVENT: Partial<Record<TrackEvent, string>> = {
  vin_search: 'vin_search',
  checkout_started: 'begin_checkout',
  purchase: 'purchase',
};

// Fields allowed through to Google; everything else (VIN, report id, email, Stripe session
// id…) stays first-party. transaction_id is orderNumber(), never the session id itself.
const GA_SAFE_KEYS = ['value', 'currency', 'method', 'items', 'transaction_id'] as const;
function gaSafe(meta?: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of GA_SAFE_KEYS) if (meta && k in meta) out[k] = meta[k];
  return out;
}

// ── Google tag queue ──
// The tag is set in the admin panel, so the browser knows it only after
// GoogleAnalytics.tsx asked /api/google-tag. Commands sent before then wait here and
// follow its consent default and config lines in order; with no tag they are dropped.
let tagState: 'waiting' | 'on' | 'off' = 'waiting';
const held: unknown[][] = [];
const listeners = new Set<() => void>();

/** What an ad or a campaign link adds to its address (the list in Google's own script). Google
 *  Analytics finds it there, and only then knows which ad a visit, and a sale, came from. */
const AD_FIELDS = /^(?:gclid|dclid|gclsrc|wbraid|gbraid|gad_source|gad_campaignid|utm_(?:source|medium|campaign|term|content|id))$/;

/** A page of ours without the VIN in /report/<VIN> and without the query string: after checkout
 *  that carries the Stripe session id, which opens a paid report. */
const safeAddress = (pathname: string) => window.location.origin + pathname.replace(/^\/report\/[^/]+/, '/report/vin');

/** The page address Google may see: the safe form, plus what an ad added to it. */
export function safePageLocation(pathname: string = window.location.pathname): string {
  const ad = [...new URLSearchParams(window.location.search)].filter(([field]) => AD_FIELDS.test(field));
  return safeAddress(pathname) + (ad.length ? `?${new URLSearchParams(ad)}` : '');
}

/** Where the visitor came from, as Google may see it. Our own pages in the safe form too: the
 *  address of a report, or of a sign-in page that leads to one, holds the VIN or the payment.
 *  Nowhere for a buyer back from Stripe, or Google credits the sale to Stripe and not to the ad. */
export function safeReferrer(): string {
  const from = document.referrer;
  if (from.startsWith('https://checkout.stripe.com/')) return '';
  return from.startsWith(`${window.location.origin}/`) ? safeAddress(new URL(from).pathname) : from;
}

/** Sends one gtag() command now, or once the tag is set up. */
export function gtagCommand(...args: unknown[]): void {
  try {
    if (typeof window === 'undefined') return;
    // Every event names its page in the safe form. Without it, Google keeps the first
    // page's address for every later event (App Router navigations don't reload).
    if (args[0] === 'event') {
      const params = args[2] && typeof args[2] === 'object' ? (args[2] as Record<string, unknown>) : {};
      if (!('page_location' in params)) args = [args[0], args[1], { ...params, page_location: safePageLocation() }];
    }
    if (tagState === 'on') window.gtag?.(...args);
    else if (tagState === 'waiting' && held.length < 50) held.push(args);
  } catch {
    /* analytics must never break the page */
  }
}

/** GoogleAnalytics.tsx calls this once: after setting up the tag (on) or finding none (off). */
export function googleTagReady(on: boolean): void {
  if (tagState !== 'waiting') return;
  tagState = on ? 'on' : 'off';
  for (const args of held.splice(0)) if (on) gtagCommand(...args);
  listeners.forEach((fn) => fn());
}

export function googleTagOn(): boolean {
  return tagState === 'on';
}

export function onGoogleTagChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** What was chosen or bought (a plan of src/lib/pricing.ts), as Google's ecommerce events describe it. */
export function reportItem(plan: { id: string; cents: number }) {
  return [{ item_id: plan.id, item_name: 'Vehicle history report', price: plan.cents / 100, quantity: 1 }];
}

/** A Stripe Checkout session id, scrambled (SHA-256): a stable order number that lets Google
 *  count each purchase once, but can't be used to open the report. */
export async function orderNumber(sessionId: string): Promise<string | null> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sessionId));
    const hex = Array.from(new Uint8Array(digest).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
    return `cvl-${hex}`;
  } catch {
    return null;
  }
}

/** Where the visitor came from. Our own pages without the query string: after checkout it holds the
 *  payment that opens the report. */
function cameFrom(): string | undefined {
  const from = document.referrer;
  return (from.startsWith(`${window.location.origin}/`) ? from.split('?')[0] : from) || undefined;
}

export function track(name: TrackEvent, meta?: Record<string, unknown>): void {
  try {
    if (typeof window === 'undefined') return;
    const body = JSON.stringify({
      name,
      path: window.location.pathname,
      referrer: cameFrom(),
      meta,
    });
    void fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});

    // Only non-identifying fields go to Google — never the VIN, report id or email.
    if (name !== 'pageview' && GA_EVENT[name]) gtagCommand('event', GA_EVENT[name] as string, gaSafe(meta));
  } catch {
    /* analytics must never break the page */
  }
}

/** Sends a Google event only (e.g. generate_lead), no first-party event row. */
export function gaEvent(name: string, params?: Record<string, unknown>): void {
  gtagCommand('event', name, params || {});
}
