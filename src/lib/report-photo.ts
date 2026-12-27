// A report's photos lie on the data provider's picture server. Our pages show them through
// /api/photo/<file>, so the browser gets the whole report from one place. Server only: the
// address of that server has no business in the browser's code.

import type { VehicleHistory } from '@/lib/vehicle-history';

const SERVER = 'https://www.clearvin.com/images/auctions/';
const SOURCE = /^https:\/\/www\.clearvin\.com\/images\/auctions\/([0-9a-f]{32}):([0-9a-f]{16,600})\.jpg$/;
const FILE = /^([0-9a-f]{32})-([0-9a-f]{16,600})\.jpg$/;

/** The picture server turns away requests without a User-Agent, and a Worker sends none by itself. */
export const PHOTO_AGENT = 'Mozilla/5.0 (compatible)';

/** Our address for one of these photos. Another address of that server is left out (''), because
 *  its name must not reach a visitor. Any other address stays as it is. */
export function photoPath(url: string): string {
  const m = url.match(SOURCE);
  if (m) return `/api/photo/${m[1]}-${m[2]}.jpg`;
  if (!/^https?:\/\/(?:[^/?#]*\.)?clearvin\.com(?:[:/?#]|$)/i.test(url)) return url;
  console.error('[photo] ACTION NEEDED: the photo addresses have a new form (src/lib/report-photo.ts), so photos are left out');
  return '';
}

/** Where the picture behind /api/photo/<file> comes from, or '' for a name we never made. */
export function photoSource(file: string): string {
  const m = file.match(FILE);
  return m ? `${SERVER}${m[1]}:${m[2]}.jpg` : '';
}

export const isReportPhoto = (url: string): boolean => SOURCE.test(url);

/** The report as sent to the browser: with our addresses for its photos. */
export function clientHistory(h: VehicleHistory): VehicleHistory {
  return { ...h, auctions: h.auctions.map((a) => ({ ...a, photos: a.photos.map(photoPath).filter(Boolean) })) };
}
