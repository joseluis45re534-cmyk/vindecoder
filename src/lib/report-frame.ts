/**
 * Rules for showing ClearVin's report page inside ours, used both on the <iframe> and as
 * the page's own Content-Security-Policy (it can also be opened in its own tab).
 *
 * The page may not be changed, and its own script runs the photo gallery, mi/km, "Show
 * contacts" and the section menu, so scripts are allowed. But the page is served from our
 * address, so it must never act as our site: without allow-same-origin the browser gives
 * it no origin, and it can't reach our cookies, storage or pages. Never add
 * allow-same-origin next to allow-scripts: together they undo the sandbox.
 *
 * allow-modals is for its Print button, allow-downloads for its Download PDF button.
 */
export const REPORT_SANDBOX = 'allow-scripts allow-modals allow-downloads allow-popups allow-popups-to-escape-sandbox';

export function reportUrl(kind: 'html' | 'pdf', vin: string, sessionId?: string): string {
  const query = new URLSearchParams({ vin });
  if (sessionId) query.set('session_id', sessionId);
  if (kind === 'html') query.set('frame', '1'); // asked for by our own page, see /api/report/html
  return `/api/report/${kind}?${query}`;
}
