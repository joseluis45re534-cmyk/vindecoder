// Our PDF of a report, drawn from its data. Our server does it (own-report.ts). When it can't, because
// Cloudflare ends a request that computes for too long, the buyer's browser draws the same PDF from the
// data the page already has (UnlockedReport.tsx). So nothing in here may need the server or name the
// provider's picture server.

import type { VehicleHistory } from '@/lib/vehicle-history';

export interface PdfPhoto {
  bytes: Uint8Array;
  kind: 'jpg' | 'png';
  /** Where it was loaded from: it tells which auction listing the photo belongs to. */
  url?: string;
}

const MAX_PHOTO_BYTES = 2_500_000;
const MAX_TOTAL_PHOTO_BYTES = 8_000_000;

async function fetchPhoto(url: string, headers: Record<string, string>, ms: number): Promise<PdfPhoto | null> {
  if (!/^(?:https:\/\/|\/api\/photo\/)/i.test(url)) return null;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'image/jpeg,image/png', ...headers } });
    const len = Number(res.headers.get('content-length') || 0);
    if (!res.ok || len > MAX_PHOTO_BYTES) {
      await res.body?.cancel();
      return null;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length < 100 || bytes.length > MAX_PHOTO_BYTES) return null;
    // Trust the bytes, not the content-type: our PDF takes only JPEG and PNG.
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { bytes, kind: 'jpg' };
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { bytes, kind: 'png' };
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Downloads up to `max` of the report's photos for the PDF. A photo that fails, is too big, isn't JPEG/PNG or
 *  takes longer than `ms` is skipped: photos never block the PDF. They all come at once, so a slow phone needs time. */
export async function loadPhotos(urls: string[], max = 12, headers: (url: string) => Record<string, string> = () => ({}), ms = 20_000): Promise<PdfPhoto[]> {
  const results = await Promise.all(urls.slice(0, max + 3).map((url) => fetchPhoto(url, headers(url), ms)));
  // Keep the PDF a sensible download: stop adding photos past ~8 MB in total.
  const out: PdfPhoto[] = [];
  let total = 0;
  for (const [i, p] of results.entries()) {
    if (!p || out.length >= max) continue;
    if (total + p.bytes.length > MAX_TOTAL_PHOTO_BYTES) break;
    total += p.bytes.length;
    out.push({ ...p, url: urls[i] });
  }
  return out;
}

/** Photos in the PDF. Listings had up to 20; the web report shows more than this too. */
const PDF_PHOTOS = 24;

/** Our PDF of a report, with up to 24 of its photos. One that fails to load is left out. */
export async function drawOwnReportPdf(history: VehicleHistory, load: (urls: string[], max: number) => Promise<PdfPhoto[]> = loadPhotos): Promise<Uint8Array> {
  const urls = history.auctions.flatMap((a) => a.photos);
  const photos = await load(urls, PDF_PHOTOS);
  const { buildHistoryPdf } = await import('@/lib/history-pdf'); // heavy: only when a PDF is asked for
  return buildHistoryPdf(history, new Date().toISOString(), { photos, photoTotal: urls.length });
}
