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
  type FullReport,
} from '@/lib/vincheck';
import { getCachedDecode, getCachedReport, nameReportVehicle, setCachedReport, updateCachedReportData } from '@/lib/report-cache';
import { completeReport, clientReport } from '@/lib/report-build';
import { PAYMENT_UNCHECKED, verifyReportEntitlement } from '@/lib/report-entitlement';
import { clearvinReportFor, clearvinFailure } from '@/lib/clearvin-orders';
import { ownReport } from '@/lib/own-report';
import { returnReport } from '@/lib/packs';
import { clientHistory } from '@/lib/report-photo';
import { shortError } from '@/lib/short-error';
import { logLookup } from '@/lib/activity-log';

export const runtime = 'edge';

export async function POST(request: Request) {
  const env = await getEnv();
  const body = (await request.json().catch(() => ({}))) as { vin?: string; sessionId?: string };
  const vin = normalizeVin(body.vin || '');
  if (!isValidVin(vin)) return NextResponse.json({ error: 'Invalid VIN.' }, { status: 400 });

  // ── ENTITLEMENT GATE (shared with /api/report/pdf) ──
  const { may: entitled, email } = await verifyReportEntitlement(env, vin, body.sessionId);
  if (entitled === undefined) {
    return NextResponse.json({ error: PAYMENT_UNCHECKED, retryable: true }, { status: 503 });
  }
  if (!entitled) {
    return NextResponse.json({ error: 'Payment required to view this report.' }, { status: 402 });
  }

  const country = request.headers.get('cf-ipcountry') || null;
  // A stored report. It is re-mapped (picks up mapping fixes) and gets the free
  // supplement (preview photos, auction lot) if it doesn't have it yet.
  const show = async (cached: FullReport) => {
    const { report, changed } = await completeReport(env, vin, cached);
    if (changed) await updateCachedReportData(env, vin, report);
    await logLookup(env, {
      vin, type: 'report', status: 'cached', email, country,
      make: report.specs?.make, model: report.specs?.model, year: report.specs?.year,
      recordsFound: report.dataPointCount,
    });
    return NextResponse.json({ success: true, vin, report: clientReport(report), cached: true });
  };
  // Nobody can make a report for this VIN: it must not use up one the buyer paid for. A stored
  // report that is older than we usually show is better than nothing.
  const noReport = async (error: string, keepOpen = false) => {
    const old = await getCachedReport(env, vin, Infinity);
    if (old) return show(old);
    const left = await returnReport(env, vin, email, body.sessionId, keepOpen).catch((err) => {
      console.error('[report] ACTION NEEDED: a report was not given back:', vin, shortError(err));
      return null;
    });
    return NextResponse.json({ error: left === null ? error : `${error} It doesn't count as one of your reports.`, notFound: true, left }, { status: 404 });
  };

  // A ClearVin purchase: order the report on first view (once per purchase), then send the page
  // our own version of it, or only its ID when the provider's original is to be shown
  // (/api/report/html). The answer never names the provider.
  let order: Awaited<ReturnType<typeof clearvinReportFor>> = null;
  try {
    order = await clearvinReportFor(env, vin, { email, sessionId: body.sessionId });
    if (order) {
      // The car's name is only for the dashboard and our list: it must never hold back the report.
      const unnamed = (err: unknown) => void console.error('[report] naming the car failed:', vin, shortError(err));
      const specs = await getCachedDecode(env, vin).catch(() => null);
      if (order.isNew && specs) await nameReportVehicle(env, vin, specs).catch(unnamed);
      await logLookup(env, {
        vin, type: 'report', status: order.isNew ? 'ok' : 'cached', email, country,
        make: specs?.make, model: specs?.model, year: specs?.year, requestId: order.reportId,
      });
      const history = await ownReport(env, vin, order);
      if (history) {
        if (!specs) await nameReportVehicle(env, vin, { vin, ...history.vehicle }).catch(unnamed); // the preview failed
        return NextResponse.json({ success: true, vin, history: clientHistory(history) });
      }
      return NextResponse.json({ success: true, vin, original: true, reportId: order.reportId });
    }
  } catch (err) {
    const { status, ...answer } = clearvinFailure(err, vin);
    // There is a report, only the provider doesn't hand it out right now: try again later.
    if (answer.notFound && order) return NextResponse.json({ error: "We couldn't open this report just now. Please try again later.", retryable: true }, { status: 503 });
    if (answer.notFound) return noReport(answer.error, answer.keepOpen);
    return NextResponse.json(answer, { status });
  }

  // Idempotent: a paid user re-viewing hits our cache and never re-queries the paid report.
  const cached = await getCachedReport(env, vin);
  if (cached) return show(cached);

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
    if (err instanceof VinCheckNotFoundError) return noReport('No records found for this VIN.');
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
