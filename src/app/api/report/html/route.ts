import { getEnv } from '@/lib/cf';
import { normalizeVin, isValidVin } from '@/lib/vincheck';
import { openReport } from '@/lib/clearvin';
import { clearvinReportFor, clearvinFailure } from '@/lib/clearvin-orders';
import { PAYMENT_UNCHECKED, verifyReportEntitlement } from '@/lib/report-entitlement';
import { REPORT_SANDBOX, reportUrl } from '@/lib/report-frame';
import { getReportDesign } from '@/lib/settings';

export const runtime = 'edge';

const HEADERS = {
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex, nofollow',
  // frame-ancestors repeats the site's X-Frame-Options in the form that also holds for a
  // page without an origin of its own (see report-frame.ts).
  'content-security-policy': `sandbox ${REPORT_SANDBOX}; frame-ancestors 'self'`,
};

/** A short page for a person, because this address is shown in a frame or a tab. Its link opens a new
 *  tab: what is opened inside the sandboxed frame gets no sign-in cookie. */
function notice(status: number, text: string, link?: { href: string; label: string }): Response {
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Vehicle history report</title><body style="font:16px/1.6 system-ui,sans-serif;color:#334155;max-width:34rem;margin:4rem auto;padding:0 1.25rem;text-align:center">
<p>${text}</p>${link ? `<p><a href="${link.href}" target="_blank" style="color:#2563eb;font-weight:600">${link.label}</a></p>` : ''}</body></html>`;
  return new Response(html, { status, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8' } });
}

// A customer's ClearVin report, character for character as ClearVin made it: never restyle, trim
// or re-map it here. It is what customers see while our own design is switched off, or when it
// can't be made (src/lib/own-report.ts). Its own <base> tag sends its links, its PDF button and
// its pictures to clearvin.com. Same gate as /api/report.
export async function GET(request: Request) {
  const env = await getEnv();
  const url = new URL(request.url);
  const vin = normalizeVin(url.searchParams.get('vin') || '');
  const sessionId = url.searchParams.get('session_id') || undefined;
  if (!isValidVin(vin)) return notice(400, 'This address has no valid VIN.');
  // With our own design switched on, this page is only the stand-in that our page asks for: in its frame and
  // behind its "Open in a new tab" (reportUrl). Any other way here, such as a bookmark, leads to our report.
  const sent = (what: 'dest' | 'site') => request.headers.get(`sec-fetch-${what}`);
  const asked = sent('dest') === 'iframe' || (url.searchParams.has('frame') && sent('site') !== 'none');
  if (!asked && (await getReportDesign(env)) === 'own') {
    const query = sessionId ? `?${new URLSearchParams({ session_id: sessionId })}` : '';
    return new Response(null, { status: 302, headers: { location: `/report/${vin}${query}`, 'cache-control': 'private, no-store' } });
  }

  // ── ENTITLEMENT GATE (shared with /api/report and /api/report/pdf) ──
  const { may: entitled, email } = await verifyReportEntitlement(env, vin, sessionId);
  const again = { href: reportUrl('html', vin, sessionId).replace(/&/g, '&amp;'), label: 'Try again in a new tab' };
  if (entitled === undefined) return notice(503, PAYMENT_UNCHECKED, again);
  if (!entitled) {
    return notice(402, 'Sign in to the account that bought this report to open it.', {
      href: `/login?next=${encodeURIComponent(`/report/${vin}`)}`,
      label: 'Sign in',
    });
  }

  try {
    const order = await clearvinReportFor(env, vin, { email, sessionId });
    if (!order) return notice(404, 'This report opens on its own page.', { href: `/report/${vin}`, label: 'Open the report' });
    const page = await openReport(env, order.reportId, 'html');
    return new Response(page.body, { headers: { ...HEADERS, 'content-type': page.contentType } });
  } catch (err) {
    const failure = clearvinFailure(err, vin);
    return notice(failure.status, failure.error, failure.retryable ? again : undefined);
  }
}
