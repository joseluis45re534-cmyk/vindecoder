import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { normalizeVin, isValidVin, getFullReport, VinCheckNotFoundError, type FullReport } from '@/lib/vincheck';
import { getCachedReport, setCachedReport, updateCachedReportData } from '@/lib/report-cache';
import { completeReport, loadPdfPhotos } from '@/lib/report-build';
import { PAYMENT_UNCHECKED, verifyReportEntitlement } from '@/lib/report-entitlement';
import { clearvinReportFor, clearvinFailure } from '@/lib/clearvin-orders';
import { openReport } from '@/lib/clearvin';
import { ownReport, ownReportPdf } from '@/lib/own-report';

export const runtime = 'edge';

function pdfFile(body: BodyInit, name: string): Response {
  return new Response(body, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${name}.pdf"`,
      'cache-control': 'private, no-store',
    },
  });
}

// PDF of the paid full report. A ClearVin purchase: our own PDF of its data or ClearVin's own
// file, untouched, as /admin/settings says (getReportDesign()). Else our PDF of the VinCheck
// data. Same entitlement gate as /api/report — serving the PDF to an unentitled caller would
// be a paywall bypass.
export async function GET(request: Request) {
  const env = await getEnv();
  const url = new URL(request.url);
  const vin = normalizeVin(url.searchParams.get('vin') || '');
  const sessionId = url.searchParams.get('session_id') || undefined;
  if (!isValidVin(vin)) return NextResponse.json({ error: 'Invalid VIN.' }, { status: 400 });

  // ── ENTITLEMENT GATE (shared with /api/report) ──
  const { may: entitled, email } = await verifyReportEntitlement(env, vin, sessionId);
  if (entitled === undefined) return NextResponse.json({ error: PAYMENT_UNCHECKED }, { status: 503 });
  if (!entitled) {
    return NextResponse.json({ error: 'Sign in to the account that bought this report to download it.' }, { status: 402 });
  }

  // When nobody can make a report any more, the page shows a stored one of any age: so do we.
  const stored = () => getCachedReport(env, vin, Infinity);
  let report: FullReport | null = null;
  let order: Awaited<ReturnType<typeof clearvinReportFor>> = null;
  try {
    order = await clearvinReportFor(env, vin, { email, sessionId });
    if (order) {
      // The page asks for the original when our own PDF didn't arrive (see downloadPdf in UnlockedReport.tsx).
      const original = url.searchParams.get('design') === 'original';
      if (original) console.error('[report/pdf] ⚠ ACTION NEEDED: our own PDF did not arrive in the browser (computing time?), sending the original:', vin);
      const history = original ? null : await ownReport(env, vin, order);
      if (history) {
        try {
          return pdfFile((await ownReportPdf(history)) as unknown as BodyInit, `carvinlookup-${vin}`);
        } catch (err) {
          console.error('[report/pdf] ⚠ ACTION NEEDED: our own PDF failed, sending the original:', vin, err);
        }
      }
      const pdf = await openReport(env, order.reportId, 'pdf');
      return pdfFile(pdf.body, `vehicle-history-report-${vin}`);
    }
  } catch (err) {
    const { status, error, notFound } = clearvinFailure(err, vin);
    if (notFound && !order) report = await stored();
    if (!report) return NextResponse.json({ error }, { status });
  }

  // Prefer the cached report (populated when the user viewed it). Fetch + cache
  // only if missing (e.g. cache expired) — same paid path as /api/report. Either
  // way the report is re-mapped and gets the free supplement (see report-build.ts).
  report ??= await getCachedReport(env, vin);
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
      if (!(err instanceof VinCheckNotFoundError)) {
        console.error('[report/pdf] fetch failed:', err);
        return NextResponse.json({ error: 'Could not prepare the report — please retry.' }, { status: 503 });
      }
      const old = await stored();
      if (!old) return NextResponse.json({ error: 'No records found for this VIN.' }, { status: 404 });
      report = (await completeReport(env, vin, old)).report;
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
    return pdfFile(bytes as unknown as BodyInit, `carvinlookup-${vin}`);
  } catch (err) {
    console.error('[report/pdf] build failed:', err);
    return NextResponse.json({ error: 'Could not generate the PDF.' }, { status: 500 });
  }
}
