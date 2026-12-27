// US Eastern time, the time zone of every date we print. By hand, because Intl takes ~100 ms on
// first use, which the Free plan can't spare.

const HOUR = 3_600_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Midnight UTC of the n-th Sunday of a month (0 = January). */
function sunday(year: number, month: number, nth: number): number {
  const weekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return Date.UTC(year, month, 1 + ((7 - weekday) % 7) + 7 * (nth - 1));
}

/** What a clock in New York shows at that moment, to be read with the getUTC… functions. */
function eastern(ms: number): Date {
  const year = new Date(ms).getUTCFullYear();
  // Daylight time: second Sunday of March to first Sunday of November, both at 2:00 local time.
  const summer = ms >= sunday(year, 2, 2) + 7 * HOUR && ms < sunday(year, 10, 1) + 6 * HOUR;
  return new Date(ms - (summer ? 4 : 5) * HOUR);
}

/** The calendar day: "2026-12-25". A UTC date is a day ahead for an evening buyer. */
export const easternDay = (ms: number): string => eastern(ms).toISOString().slice(0, 10);

/** "Dec 28, 2026, 3:42 PM ET", as on /account. */
export function easternTime(ms: number): string {
  const t = eastern(ms);
  const h = t.getUTCHours();
  const time = `${h % 12 || 12}:${String(t.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  return `${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}, ${t.getUTCFullYear()}, ${time} ET`;
}
