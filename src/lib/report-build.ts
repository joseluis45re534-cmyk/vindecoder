// Completes a paid report with free data from the same provider. Runs only after
// the entitlement gate, from /api/report and /api/report/pdf:
//   - the free preview (normally cached in D1 when the customer searched): the real
//     auction photos, specs and record counts the paid report leaves out;
//   - the public auction lookup: the Copart/IAAI lot the preview counts but the
//     paid report omits (damage, seller, title document, photos);
//   - an exact-VIN retail listing photo (key-free CDN), as before.
// None of these calls is billed. The supplement is stored with the cached report,
// so it is loaded once per report; a part that failed is retried on a later view.

import type { Env } from '@/db';
import { goodcarBrandImageUrl, type FullReport } from '@/lib/goodcar';
import { loadPhotos, type PdfPhoto } from '@/lib/own-report-pdf';
import { isReportPhoto, PHOTO_AGENT } from '@/lib/report-photo';
import {
  previewVin,
  fetchAuctionLots,
  rebuildReport,
  hasProviderPayload,
  type PreviewResult,
  type ReportSupplement,
} from '@/lib/vincheck';
import { getCachedDecode } from '@/lib/report-cache';
import { exactVinPhoto } from '@/lib/vehicle-api';

async function loadPreview(env: Partial<Env>, vin: string): Promise<PreviewResult | null> {
  try {
    const cached = (await getCachedDecode(env, vin)) as PreviewResult | null;
    // A cached VinCheck preview carries recordsFound; older decode rows don't. A
    // ClearVin preview never fills gaps in a VinCheck report.
    if (cached?.recordsFound && cached.provider !== 'clearvin') return cached;
    if (!env.VINCHECK_API_KEY) return null;
    return await previewVin(vin); // FREE: the preview is never billed
  } catch {
    return null;
  }
}

const sameSupplement = (a: ReportSupplement | null, b: ReportSupplement | null) =>
  JSON.stringify({ ...a, loadedAt: undefined }) === JSON.stringify({ ...b, loadedAt: undefined });

/** Re-maps the report from its raw payload and merges the free supplement, loading
 *  whatever part of it is missing. `changed` = the supplement was (re)loaded with new
 *  content, so the caller should store the result. Never throws: on any failure the
 *  paid report is returned as it came, so the extras can't cost a customer the report. */
export async function completeReport(
  env: Partial<Env>,
  vin: string,
  base: FullReport,
): Promise<{ report: FullReport; changed: boolean }> {
  try {
    return await complete(env, vin, base);
  } catch (err) {
    console.error('[report-build] supplement failed, serving the paid report as is:', err);
    if (!base.brandImageUrl) base.brandImageUrl = goodcarBrandImageUrl(base.specs?.make);
    return { report: base, changed: false };
  }
}

async function complete(env: Partial<Env>, vin: string, base: FullReport): Promise<{ report: FullReport; changed: boolean }> {
  if (!hasProviderPayload(base)) {
    // An older provider's cached row: nothing to re-map or supplement.
    if (!base.brandImageUrl) base.brandImageUrl = goodcarBrandImageUrl(base.specs?.make);
    return { report: base, changed: false };
  }
  const prev = (base.supplement ?? null) as ReportSupplement | null;
  const testMode = rebuildReport(base, null).testMode === true;
  const needPreview = !prev?.preview;
  // Test reports are sample data (a canned vehicle), so they never get real data
  // for the VIN: no auction lookup, no retail photo.
  const needLots = !testMode && !Array.isArray(prev?.auctionLots);
  const needRetail = !testMode && (!prev || prev.retailPhoto === undefined);

  let supplement = prev;
  if (needPreview || needLots || needRetail) {
    const [preview, auctionLots, retailPhoto] = await Promise.all([
      needPreview ? loadPreview(env, vin) : Promise.resolve(prev?.preview ?? null),
      needLots ? fetchAuctionLots(vin) : Promise.resolve(prev?.auctionLots ?? null),
      needRetail ? exactVinPhoto(vin).then((u) => u ?? null, () => null) : Promise.resolve(prev?.retailPhoto ?? null),
    ]);
    supplement = { preview, auctionLots, retailPhoto, loadedAt: new Date().toISOString() };
  }
  const changed = !sameSupplement(prev, supplement);

  const report = rebuildReport(base, changed ? supplement : prev);
  report.brandImageUrl = goodcarBrandImageUrl(report.specs?.make);
  return { report, changed };
}

/** The report as sent to the browser: without the provider's raw payload (it carries
 *  our account balance and the charge) or the stored supplement. */
export function clientReport(report: FullReport): FullReport {
  const copy: FullReport = { ...report };
  delete copy.raw;
  delete copy.supplement;
  return copy;
}

// ---------- Photos for the PDF ----------

export type { PdfPhoto } from '@/lib/own-report-pdf';

/** Downloads up to `max` of the report's photos for the PDF, on our server. */
export const loadPdfPhotos = (urls: string[], max = 12): Promise<PdfPhoto[]> =>
  loadPhotos(urls, max, (url): Record<string, string> => (isReportPhoto(url) ? { 'User-Agent': PHOTO_AGENT } : {}), 6000);
