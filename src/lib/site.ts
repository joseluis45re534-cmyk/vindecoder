// Central site metadata used across SEO surfaces (metadata, sitemap, robots, JSON-LD).
// Override the canonical origin per-environment with NEXT_PUBLIC_SITE_URL.

const FALLBACK_SITE_URL = 'https://carvinlookup.us';

// Always resolve to a valid absolute origin. A protocol-less env value
// (e.g. "carvinlookup.us") would otherwise make `new URL(SITE_URL)` throw and
// 500 every page, so we normalize defensively.
function normalizeSiteUrl(raw?: string): string {
  let u = (raw || '').trim();
  if (!u) return FALLBACK_SITE_URL;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    return new URL(u).origin;
  } catch {
    return FALLBACK_SITE_URL;
  }
}

export const SITE_URL = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const SITE_NAME = 'CarVinLookup';

// Keep within ~160 chars (Google's snippet width). Only claim what the report
// provider actually supplies — see /data-sources. License-plate search is not
// live yet (it ships with the ClearVin integration), so it is not promised here.
export const SITE_DESCRIPTION =
  'Run a U.S. vehicle history report by VIN: a free preview, then title brands, salvage and flood records, a theft check, lien records, and odometer readings.';

export const SITE_TAGLINE = 'U.S. Vehicle History Reports by VIN';

// Stable content-revision date (ISO yyyy-mm-dd). Drives sitemap <lastmod>, the
// visible "Last reviewed" line on money pages, and schema dateModified. Bump it
// ONLY when evergreen page content materially changes — never use new Date().
export const CONTENT_REVISED = '2026-11-24';

/**
 * The day (YYYY-MM-DD) a fixed page last changed in a way its reader would notice. Pages without an entry last changed
 * on CONTENT_REVISED. The sitemap sends these dates to search engines, and pages that print or mark up a date take it
 * from here too, so they can't disagree. Set a page's date by hand when you change what it says: never compute it, and
 * leave it alone for layout and code.
 */
const PAGE_REVISED: Record<string, string> = {
  '/': '2027-01-01',
  '/vin-check': '2027-01-01',
  '/vin-check/[brand]': '2027-01-01',
  '/pricing': '2026-12-27',
  '/how-to': '2027-01-01',
  '/window-sticker': '2026-12-31',
  '/auctions': '2026-12-31',
  '/auto-loan-calculator': '2026-12-31',
  '/lease-calculator': '2026-12-31',
  '/depreciation-calculator': '2026-12-31',
  '/problems': '2027-01-01',
  '/most-totaled-cars': '2027-01-01',
  '/most-flooded-cars': '2027-01-01',
  '/worst-cars-to-buy': '2027-01-01',
  '/glossary': '2027-01-01',
  '/about': '2026-12-27',
  '/contact': '2026-12-25',
  '/report/[sample]': '2026-12-28',
  // The legal pages print these as "Last updated".
  '/terms': '2026-12-30',
  '/privacy': '2026-12-31',
  '/cookies': '2026-12-30',
  '/refund': '2026-12-26',
};
export const pageRevised = (path: string): string => PAGE_REVISED[path] ?? CONTENT_REVISED;

/** True for a real YYYY-MM-DD date (guards per-page `reviewed` values). */
export function isIsoDate(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

/** YYYY-MM-DD that /data-sources was last checked against what the provider supplies: the page prints it, the sitemap repeats it. */
export const DATA_SOURCES_REVIEWED = '2026-12-27';

/** "November 24, 2026" — human form of CONTENT_REVISED for visible dates. */
export function formatRevised(iso: string = CONTENT_REVISED): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  });
}

// Official brand profiles for Organization `sameAs` (entity signals for Google
// and AI engines). Add ONLY real, live profile URLs you control — e.g.
// 'https://www.linkedin.com/company/…', 'https://www.facebook.com/…',
// 'https://x.com/…', 'https://www.trustpilot.com/review/carvinlookup.us'.
export const SOCIAL_PROFILES: string[] = [];

// Official NMVTIS consumer-access disclaimer (U.S. DOJ). Products that include
// NMVTIS data must make it available to consumers: /terms#nmvtis-disclaimer carries
// the full text (components/legal/NmvtisDisclaimer.tsx), /data-sources a short version,
// and both link these originals (verified live 2026-12-17).
export const NMVTIS_DISCLAIMER_URL =
  'https://vehiclehistory.bja.ojp.gov/sites/vehiclehist/files/media/document/CAPDisclaimer_1_0.pdf';
export const NMVTIS_DISCLAIMER_SUMMARY_URL =
  'https://vehiclehistory.bja.ojp.gov/sites/vehiclehist/files/media/document/CAPDisclaimerSUMMARY062112.pdf';

// Single source of truth for NAP (name / address / phone) so the footer and the
// Organization JSON-LD never diverge. Set SUPPORT_PHONE once you have a number.
export const SUPPORT_EMAIL = 'support@carvinlookup.us';
// Typed as string (not the '' literal) so the "phone present" branches compile.
export const SUPPORT_PHONE: string = ''; // e.g. '+1-303-555-0100' — leave '' to hide it
export const SITE_ADDRESS = {
  line1: '1500 N Grant St',
  line2: 'Ste N',
  city: 'Denver',
  region: 'CO',
  postalCode: '80203',
  country: 'US',
};
