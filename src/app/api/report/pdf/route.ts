import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { normalizeVin, isValidVin, getFullReport, VinCheckNotFoundError } from '@/lib/vincheck';
import { getCachedReport, setCachedReport, updateCachedReportData } from '@/lib/report-cache';
import { completeReport, loadPdfPhotos } from '@/lib/report-build';
import { PAYMENT_UNCHECKED, verifyReportEntitlement } from '@/lib/report-entitlement';
import { clearvinReportFor, clearvinFailure } from '@/lib/clearvin-orders';
import { openReport } from '@/lib/clearvin';
import { currentUserEmail } from '@/lib/activity-log';

export const runtime = 'edge';

// PDF of the paid full report: ClearVin's own file, untouched, for a ClearVin purchase,
// else our branded PDF of the VinCheck data. Same entitlement gate as /api/report —
// serving the PDF to an unentitled caller would be a paywall bypass.
export async function GET(request: Request) {
  const env = await getEnv();
  const url = new URL(request.url);
  const vin = normalizeVin(url.searchParams.get('vin') || '');
  const sessionId = url.searchParams.get('session_id') || undefined;
  if (!isValidVin(vin)) return NextResponse.json({ error: 'Invalid VIN.' }, { status: 400 });

  // ── ENTITLEMENT GATE (shared with /api/report) ──
  const entitled = await verifyReportEntitlement(env, vin, sessionId);
  if (entitled === undefined) return NextResponse.json({ error: PAYMENT_UNCHECKED }, { status: 503 });
  if (!entitled) {
    return NextResponse.json({ error: 'Payment required to download this report.' }, { status: 402 });
  }

  try {
    const order = await clearvinReportFor(env, vin, { email: await currentUserEmail(), sessionId });
    if (order) {
      const pdf = await openReport(env, order.reportId, 'pdf');
      return new Response(pdf.body, {
        headers: {
          'content-type': pdf.contentType,
          'content-disposition': `attachment; filename="vehicle-history-report-${vin}.pdf"`,
          'cache-control': 'private, no-store',
        },
      });
    }
  } catch (err) {
    const { status, ...answer } = clearvinFailure(err, vin);
    return NextResponse.json(answer, { status });
  }

  // Prefer the cached report (populated when the user viewed it). Fetch + cache
  // only if missing (e.g. cache expired) — same paid path as /api/report. Either
  // way the report is re-mapped and gets the free supplement (see report-build.ts).
  let report = await getCachedReport(env, vin);
  if (report) {
    const done = await completeReport(env, vin, report);
    if (done.changed) await updateCachedReportData(env, vin, done.report);
    report = done.report;
  } else {
    if (!env.VINCHECK_API_KEY) {
      return NextResponse.json({ error: 'Report service is temporarily unavailable.' }, { status: 503 });
    }
    try {
      const paid = await getFullReport(vin); // PAID: charged on success only; idempotent
      report = (await completeReport(env, vin, paid)).report;
      await setCachedReport(env, vin, report);
    } catch (err) {
      if (err instanceof VinCheckNotFoundError) {
        return NextResponse.json({ error: 'No records found for this VIN.' }, { status: 404 });
      }
      console.error('[report/pdf] fetch failed:', err);
      return NextResponse.json({ error: 'Could not prepare the report — please retry.' }, { status: 503 });
    }
  }

  try {
    // Up to 12 of the vehicle's photos, embedded in the PDF (best-effort: a photo
    // that can't be downloaded is skipped, never fails the PDF).
    const photoUrls = Array.isArray(report.photos) ? (report.photos as string[]) : [];
    const photos = await loadPdfPhotos(photoUrls, 12);
    // Dynamic import so pdf-lib (heavy) loads only when a PDF is actually
    // requested — keeps it out of the shared edge bundle's hot path.
    const { buildReportPdf } = await import('@/lib/report-pdf');
    const bytes = await buildReportPdf(report, new Date().toISOString(), { photos, photoTotal: photoUrls.length });
    // Uint8Array is a valid edge/Workers response body; cast past the strict
    // BodyInit generic.
    return new Response(bytes as unknown as BodyInit, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="carvinlookup-${vin}.pdf"`,
        'cache-control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('[report/pdf] build failed:', err);
    return NextResponse.json({ error: 'Could not generate the PDF.' }, { status: 500 });
  }
}
