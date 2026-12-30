import { NextResponse } from 'next/server';
import { getEnv, returnUrl } from '@/lib/cf';
import {
  decodeVin, // VinCheck FREE preview (records_found counts + vehicle + market value)
  normalizeVin,
  isValidVin,
  VinCheckNotFoundError,
  VinCheckAuthError,
  VinCheckInsufficientBalanceError,
  VinCheckRateLimitError,
  VinCheckTimeoutError,
  type PreviewResult,
} from '@/lib/vincheck';
import { previewClearvin, ClearvinError } from '@/lib/clearvin';
import { getReportProvider } from '@/lib/settings';
import { goodcarBrandImageUrl } from '@/lib/goodcar'; // provider-agnostic make-logo fallback
import { getCachedDecode, setCachedDecode } from '@/lib/report-cache';
import { allowRequestAtomic } from '@/lib/rate-limit';
import { clientIp, ipBucket } from '@/lib/ip';
import { exactVinPhoto } from '@/lib/vehicle-api';
import { photoPath } from '@/lib/report-photo';
import { logLookup } from '@/lib/activity-log';
import { CONSENT_VERSION } from '@/lib/followup-terms';
import { enroll } from '@/lib/followups';
import { shortError } from '@/lib/short-error';

// Total records surfaced in a preview (drives the admin activity log's count).
function previewRecordTotal(rf?: { titleRecords: number; accidentOrDamage: number; odometerReadings: number; auctionRecords: number; recalls: number; photos: number }): number | null {
  return rf ? rf.titleRecords + rf.accidentOrDamage + rf.odometerReadings + rf.auctionRecords + rf.recalls + rf.photos : null;
}

/** The preview as sent to the browser: our address for the photo, and in place of the provider's
 *  name only what the page needs to know. ClearVin counts the kinds of damage named in auction
 *  listings, not accident records. The stored copy keeps the name (see the cache check below). */
function clientPreview({ provider, ...p }: Partial<PreviewResult>) {
  return { ...p, photoUrl: p.photoUrl && photoPath(p.photoUrl), auctionDamage: provider === 'clearvin' };
}

export const runtime = 'edge';

// ─────────────────────────────────────────────────────────────────────────────
// COST GUARD — this is the FREE, pre-payment preview (VinCheck /vins/{vin}/preview or
// ClearVin /preview, never charged). It must NEVER call the paid getFullReport() or
// buyReport(); those live only behind the entitlement gate. Do not import them here.
// ─────────────────────────────────────────────────────────────────────────────
export async function POST(request: Request) {
  const env = await getEnv();
  const body = (await request.json().catch(() => ({}))) as { vin?: string; email?: string; emails?: unknown };
  const vin = normalizeVin(body.vin || '');
  // Lead email captured by the preview gate (basic validation; logged with the VIN).
  const email = typeof body.email === 'string' && body.email.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(body.email.trim())
    ? body.email.trim().toLowerCase()
    : null;
  // Follow-up emails only for people whose browser showed them the line about these emails.
  const followUp = async (preview: Partial<PreviewResult>) => {
    if (email && body.emails === CONSENT_VERSION) await enroll(env, { email, vin, country, preview, site: returnUrl(request, env) });
  };

  if (!isValidVin(vin)) {
    return NextResponse.json({ error: 'Enter a valid 17-character VIN.' }, { status: 400 });
  }

  // Anti-scrape: rate-limit free previews per IP.
  const ip = clientIp(request);
  const country = request.headers.get('cf-ipcountry') || null;
  const perHour = Number(env.PREVIEW_RATE_LIMIT_PER_HOUR) || 20;
  // A database that fails for a moment must not cost the visitor the preview: it only counts and stores here.
  if (!(await allowRequestAtomic(env, 'preview', ipBucket(ip), perHour).catch(() => true))) {
    return NextResponse.json({ error: 'Too many lookups right now — please try again in a little while.' }, { status: 429 });
  }

  // Serve from cache to avoid re-querying repeat lookups. A preview from the other
  // provider doesn't count: its record counts may not match the report we would sell.
  const provider = await getReportProvider(env);
  const cached = (await getCachedDecode(env, vin).catch(() => null)) as Partial<PreviewResult> | null;
  if (cached && (cached.provider ?? 'vincheck') === provider) {
    if (!cached.brandImageUrl) cached.brandImageUrl = goodcarBrandImageUrl(cached.make);
    const c = cached;
    await logLookup(env, {
      vin, type: 'preview', status: 'cached', country, ip, email,
      make: cached.make, model: cached.model, year: cached.year,
      recordsFound: previewRecordTotal(c.recordsFound), testMode: c.testMode,
    });
    await followUp(cached);
    return NextResponse.json({ success: true, vin, specs: clientPreview(cached), cached: true });
  }

  if (provider === 'vincheck' && !env.VINCHECK_API_KEY) {
    return NextResponse.json({ error: 'Vehicle lookup is temporarily unavailable.', configured: false }, { status: 503 });
  }

  try {
    // Preview + best-effort exact-VIN photo (key-free CDN) run in parallel, so the
    // photo never adds latency or fails the preview. undefined = no verified photo
    // of this exact VIN (→ the page shows a neutral placeholder, never a stand-in).
    const [preview, photoUrl] = await Promise.all([
      provider === 'clearvin' ? previewClearvin(env, vin) : decodeVin(vin), // both FREE
      exactVinPhoto(vin),
    ]);
    if (photoUrl && !preview.photoUrl) preview.photoUrl = photoUrl;
    preview.brandImageUrl = goodcarBrandImageUrl(preview.make);
    // preview is a superset of VehicleSpecs (adds recordsFound + marketValue),
    // both cached and returned so the paywall teaser can show the record counts.
    await setCachedDecode(env, vin, preview).catch((err) => console.error('[preview] storing it failed:', shortError(err)));
    await logLookup(env, {
      vin, type: 'preview', status: 'ok', country, ip, email, testMode: preview.testMode,
      make: preview.make, model: preview.model, year: preview.year,
      recordsFound: previewRecordTotal(preview.recordsFound),
    });
    await followUp(preview);
    return NextResponse.json({ success: true, vin, specs: clientPreview(preview) });
  } catch (err) {
    const problem = err instanceof ClearvinError ? err.problem : null;
    if (err instanceof VinCheckNotFoundError || problem === 'not_found' || problem === 'invalid_vin') {
      await logLookup(env, { vin, type: 'preview', status: 'not_found', country, ip, email });
      return NextResponse.json({ error: "We couldn't find records for this VIN.", notFound: true }, { status: 404 });
    }
    if (problem && problem !== 'busy' && problem !== 'timeout') {
      console.error('[clearvin] preview failed:', err);
      return NextResponse.json({ error: 'Vehicle lookup is temporarily unavailable.' }, { status: 503 });
    }
    if (err instanceof VinCheckAuthError) {
      console.error('[vincheck] auth issue on preview (check VINCHECK_API_KEY):', err);
      return NextResponse.json({ error: 'Vehicle lookup is temporarily unavailable.' }, { status: 503 });
    }
    if (err instanceof VinCheckInsufficientBalanceError) {
      // Preview is free, so this is unexpected — surface as temporary outage.
      console.error('[vincheck] insufficient balance on FREE preview (unexpected):', err);
      return NextResponse.json({ error: 'Vehicle lookup is temporarily unavailable.' }, { status: 503 });
    }
    if (err instanceof VinCheckRateLimitError || problem === 'busy') {
      return NextResponse.json({ error: 'Busy right now — please try again shortly.' }, { status: 429 });
    }
    if (err instanceof VinCheckTimeoutError || problem === 'timeout') {
      return NextResponse.json({ error: 'The lookup timed out — please retry.', retryable: true }, { status: 504 });
    }
    console.error('[preview] error:', err);
    return NextResponse.json({ error: 'Lookup failed — please retry.' }, { status: 500 });
  }
}
