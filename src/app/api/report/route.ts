import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import {
  getFullReport,
  normalizeVin,
  isValidVin,
  VinCheckNotFoundError,
  VinCheckInsufficientBalanceError,
  VinCheckInProgressError,
  VinCheckProviderError,
  VinCheckRateLimitError,
  VinCheckTimeoutError,
} from '@/lib/vincheck';
import { getCachedDecode, getCachedReport, nameReportVehicle, setCachedReport, updateCachedReportData } from '@/lib/report-cache';
import { completeReport, clientReport } from '@/lib/report-build';
import { PAYMENT_UNCHECKED, verifyReportEntitlement } from '@/lib/report-entitlement';
import { clearvinReportFor, clearvinFailure } from '@/lib/clearvin-orders';
import { logLookup, currentUserEmail } from '@/lib/activity-log';

export const runtime = 'edge';

export async function POST(request: Request) {
  const env = await getEnv();
  const body = (await request.json().catch(() => ({}))) as { vin?: string; sessionId?: string };
  const vin = normalizeVin(body.vin || '');
  if (!isValidVin(vin)) return NextResponse.json({ error: 'Invalid VIN.' }, { status: 400 });

  // ── ENTITLEMENT GATE (shared with /api/report/pdf) ──
  const entitled = await verifyReportEntitlement(env, vin, body.sessionId);
  if (entitled === undefined) {
    return NextResponse.json({ error: PAYMENT_UNCHECKED, retryable: true }, { status: 503 });
  }
  if (!entitled) {
    return NextResponse.json({ error: 'Payment required to view this report.' }, { status: 402 });
  }

  const country = request.headers.get('cf-ipcountry') || null;
  const email = await currentUserEmail();

  // A ClearVin purchase: order the report on first view (once per purchase), then hand
  // the page its ID. The report itself is shown unmodified by /api/report/html.
  try {
    const order = await clearvinReportFor(env, vin, { email, sessionId: body.sessionId });
    if (order) {
      const specs = await getCachedDecode(env, vin);
      if (order.isNew && specs) await nameReportVehicle(env, vin, specs);
      await logLookup(env, {
        vin, type: 'report', status: order.isNew ? 'ok' : 'cached', email, country,
        make: specs?.make, model: specs?.model, year: specs?.year, requestId: order.reportId,
      });
      return NextResponse.json({ success: true, vin, provider: 'clearvin', reportId: order.reportId });
    }
  } catch (err) {
    const { status, ...answer } = clearvinFailure(err, vin);
    return NextResponse.json(answer, { status });
  }

  // Idempotent: a paid user re-viewing hits our cache and never re-queries the paid
  // report. The cached payload is re-mapped (picks up mapping fixes) and gets the
  // free supplement (preview photos, auction lot) if it doesn't have it yet.
  const cached = await getCachedReport(env, vin);
  if (cached) {
    const { report, changed } = await completeReport(env, vin, cached);
    if (changed) await updateCachedReportData(env, vin, report);
    await logLookup(env, {
      vin, type: 'report', status: 'cached', email, country,
      make: report.specs?.make, model: report.specs?.model, year: report.specs?.year,
      recordsFound: report.dataPointCount,
    });
    return NextResponse.json({ success: true, vin, report: clientReport(report), cached: true });
  }

  if (!env.VINCHECK_API_KEY) {
    return NextResponse.json({ error: 'Report service is temporarily unavailable.', retryable: true }, { status: 503 });
  }

  try {
    // PAID VinCheck report. Idempotency-Key defaults to `report:{vin}` inside
    // getFullReport, so retries never double-charge and VinCheck's own 30-day VIN
    // cache is honored. Then the free supplement (preview photos, auction lot,
    // exact-VIN retail photo) fills what the paid payload leaves out.
    const paid = await getFullReport(vin); // PAID: charged on success only; safe to retry (idempotent)
    const { report } = await completeReport(env, vin, paid);
    await setCachedReport(env, vin, report);
    await logLookup(env, {
      vin, type: 'report', status: 'ok', email, country,
      make: report.specs?.make, model: report.specs?.model, year: report.specs?.year,
      recordsFound: report.dataPointCount,
    });
    return NextResponse.json({ success: true, vin, report: clientReport(report) });
  } catch (err) {
    if (err instanceof VinCheckNotFoundError) {
      return NextResponse.json({ error: 'No records found for this VIN.', notFound: true }, { status: 404 });
    }
    // ── CRITICAL: our prepaid VinCheck balance is exhausted, but the CUSTOMER has
    // already paid us. Never revoke entitlement and never show "no report". The
    // report was NOT charged (402 = not generated), so a retry after top-up bills
    // exactly once. Alert the operator loudly to top up.
    if (err instanceof VinCheckInsufficientBalanceError) {
      console.error('[vincheck] ⚠ INSUFFICIENT BALANCE — customer paid but report cannot be generated. Top up at vincheck.it.com admin. VIN:', vin, err);
      return NextResponse.json(
        { error: "Your report is being finalized — please retry in a few minutes.", retryable: true },
        { status: 503 },
      );
    }
    // 409 still-processing, 502 provider/generation, 429 rate-limit, timeout —
    // none are charged; keep entitlement and ask the client to retry.
    if (
      err instanceof VinCheckInProgressError ||
      err instanceof VinCheckProviderError ||
      err instanceof VinCheckRateLimitError ||
      err instanceof VinCheckTimeoutError
    ) {
      console.warn('[report] transient VinCheck error after entitlement — client will retry:', (err as Error).name);
      return NextResponse.json({ error: "We're preparing your report — please retry in a moment.", retryable: true }, { status: 503 });
    }
    // The user has paid — never charge-and-show-nothing. Keep entitlement; retry.
    console.error('[report] fetch failed after entitlement:', err);
    return NextResponse.json({ error: "We're preparing your report — please retry in a moment.", retryable: true }, { status: 503 });
  }
}
