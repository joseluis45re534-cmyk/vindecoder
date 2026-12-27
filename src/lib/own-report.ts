// A bought ClearVin report in our own design: opened as data (free) and read into our own report.
//
// The buyer has paid, so whenever we can't make our report while the provider's original opens, they
// get the original page and PDF, and the log says so loudly. Only when the original doesn't open
// either is it an error, and the page says what to do.

import type { Env } from '@/db';
import { ClearvinError, openReport, openReportData } from '@/lib/clearvin';
import { cannotMap, mapClearvinReport } from '@/lib/clearvin-report';
import { lastBoughtReport, type ReportOrder } from '@/lib/clearvin-orders';
import { loadPdfPhotos } from '@/lib/report-build';
import { historyModel } from '@/lib/history-model';
import { getReportDesign, readSettingOrThrow } from '@/lib/settings';
import type { HistoryPart, VehicleHistory } from '@/lib/vehicle-history';

/** Photos in the PDF. The web report shows all of them. */
const PDF_PHOTOS = 12;

/** Our version of a report, or an Error that says why there is none. Throws ClearvinError only
 *  when the provider refused the data or didn't answer. */
async function read(env: Partial<Env>, vin: string, order: Pick<ReportOrder, 'reportId' | 'madeOn'>): Promise<VehicleHistory | Error> {
  try {
    const report = await openReportData(env, vin, order.reportId);
    const why = cannotMap(report);
    return why ? new Error(why) : mapClearvinReport(vin, order.reportId, order.madeOn, report);
  } catch (err) {
    if (err instanceof ClearvinError && err.problem !== 'bad_answer') throw err;
    return err instanceof Error ? err : new Error(String(err));
  }
}

/** The report in our design. Null means: show the provider's original. */
export async function ownReport(env: Partial<Env>, vin: string, order: ReportOrder): Promise<VehicleHistory | null> {
  if ((await getReportDesign(env, readSettingOrThrow)) !== 'own') return null;
  const history = await read(env, vin, order).catch(async (err) => {
    // Too many requests this minute: ours opens again in a moment. Anything else can concern the data
    // alone, so see whether the original opens. When it doesn't either, this throws, and the page says so.
    if (!(err instanceof ClearvinError) || err.problem === 'busy') throw err;
    await openReport(env, order.reportId, 'html');
    return err;
  });
  if (!(history instanceof Error)) return history;
  console.error('[report] ⚠ ACTION NEEDED: our own report could not be made, showing the original:', vin, order.reportId, history.message);
  return null;
}

/** Our PDF of a report, with up to 12 of its photos. */
export async function ownReportPdf(history: VehicleHistory): Promise<Uint8Array> {
  const urls = history.auctions.flatMap((a) => a.photos);
  const photos = await loadPdfPhotos(urls, PDF_PHOTOS); // one that fails is left out
  const { buildHistoryPdf } = await import('@/lib/history-pdf'); // heavy: only when a PDF is asked for
  return buildHistoryPdf(history, new Date().toISOString(), { photos, photoTotal: urls.length });
}

// ---------- Trying it out (admin) ----------

const PART: Record<HistoryPart, string> = {
  titles: 'titles', salvage: 'insurance, junk and salvage', odometer: 'odometer', auctions: 'auctions', recalls: 'recalls', theft: 'theft, impound and liens',
  titleEntries: 'title history of motor vehicle departments', owners: 'owners', inspections: 'inspections',
};

export interface OwnReportTrial {
  /** There was a bought report to try it with. */
  tested: boolean;
  /** What came of it, in words for the admin. */
  message: string;
  /** Our version of that report. Missing when its buyer would get the original instead. */
  history?: VehicleHistory;
}

/** Makes our version of the report that was bought last, whichever design is switched on. */
export async function tryOwnReport(env: Partial<Env>): Promise<OwnReportTrial> {
  const last = await lastBoughtReport(env);
  if (!last) return { tested: false, message: 'No report has been bought yet, so there was nothing to try it with.' };
  const { vin, reportId } = last;
  try {
    const history = await read(env, vin, last);
    if (history instanceof Error) return { tested: true, message: `Report ${reportId} can't be shown in our design: ${history.message}.` };
    try {
      historyModel(history); // the page and the PDF are made from this
    } catch (err) {
      return { tested: true, message: `Report ${reportId} can't be shown in our design: ${err instanceof Error ? err.message : 'unexpected error'}.` };
    }
    const { year, make, model } = history.vehicle;
    const lacking = history.missing.map((p) => PART[p]).join('; ');
    const result = lacking ? `it works, but ClearVin sends no data on ${lacking}. Our report says "Not available" there.` : 'it works, and every part has data.';
    return { tested: true, history, message: `Tried with report ${reportId} (${[year, make, model].filter(Boolean).join(' ')}): ${result}` };
  } catch (err) {
    return { tested: true, message: `ClearVin did not open report ${reportId}: ${err instanceof Error ? err.message : 'unexpected error'}` };
  }
}
