// Blog automation schedule: shape, defaults, the "is a writing run due?" check,
// and the publishing times of a day. Two separate clocks:
//   - writing: when a run starts (mode, timeOfDay) and how many drafts it writes
//     (qtyPerRun; the hourly heartbeat writes them one at a time, see `pending`)
//   - publishing: finished posts go live `postsPerDay` a day, evenly spaced from
//     timeOfDay (publishTimes / nextSlots; blog-calendar.ts assigns them)
// Stored in the `settings` table under key `blog_schedule` (see settings.ts).
// Pure module (no DB import) so it's safe to use anywhere.

export type ScheduleMode = 'on_trigger' | 'daily' | 'weekly' | 'interval';

export interface BlogSchedule {
  enabled: boolean;
  mode: ScheduleMode;
  /** "HH:MM" 24h, local to `timezone` (daily/weekly). */
  timeOfDay: string;
  /** 0=Sun … 6=Sat (weekly). */
  weekday: number;
  /** Hours between runs (interval). */
  intervalHours: number;
  /** IANA timezone, e.g. "America/New_York". */
  timezone: string;
  /** Drafts to write per run. */
  qtyPerRun: number;
  /** Drafts of the current run still to write. */
  pending: number;
  /** How many posts go live per day. */
  postsPerDay: number;
  /** Put a draft on the publishing calendar by itself when quality clears the threshold. */
  autoPublish: boolean;
  /** 0–100. Posts below this go to `in_review` instead of `published`. */
  minQualityToPublish: number;
  /** Workers AI neurons the automation may spend on new pictures per UTC day (10,000 are free). */
  imageNeuronsPerDay: number;
  /** When the last run started. */
  lastRunAt: string | null;
}

export const MAX_POSTS_PER_DAY = 12;

export const DEFAULT_SCHEDULE: BlogSchedule = {
  enabled: false,
  mode: 'daily',
  timeOfDay: '09:00',
  weekday: 1,
  intervalHours: 24,
  timezone: 'America/New_York',
  qtyPerRun: 1,
  pending: 0,
  postsPerDay: 4,
  autoPublish: true,
  minQualityToPublish: 80,
  imageNeuronsPerDay: 10_000,
  lastRunAt: null,
};

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function partsInTz(d: Date, timezone: string) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23', // hour12: false prints midnight as "24" in some engines
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value || '';
  return {
    ymd: `${get('year')}-${get('month')}-${get('day')}`,
    weekday: WD[get('weekday')] ?? 0,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

/** "HH:MM" -> minutes after midnight (09:00 when unreadable). */
function startMinutes(s: Pick<BlogSchedule, 'timeOfDay'>): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.timeOfDay || '');
  return m ? Math.min(23 * 60 + 59, Number(m[1]) * 60 + Number(m[2])) : 9 * 60;
}

const LAST_SLOT = 22 * 60;

/** Publishing times of one day, in minutes after local midnight: 4 from 09:00 -> 9, 12, 3 and 6 o'clock. */
export function publishTimes(s: Pick<BlogSchedule, 'timeOfDay' | 'postsPerDay'>): number[] {
  const n = Math.max(1, Math.min(MAX_POSTS_PER_DAY, Math.round(s.postsPerDay) || 1));
  const start = startMinutes(s);
  // Up to 3 hours apart, ending by 10 pm; a very late start just packs them closer.
  const gap = n > 1 ? Math.max(1, Math.min(180, Math.floor((Math.max(LAST_SLOT, start) - start) / (n - 1)))) : 0;
  return Array.from({ length: n }, (_, i) => Math.min(23 * 60 + 59, start + i * gap));
}

/** The UTC moment of a local wall-clock time (daylight saving included). */
export function zonedTime(ymd: string, minutes: number, timezone: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, minutes);
  const offset = (at: number) => {
    const p = partsInTz(new Date(at), timezone);
    const [py, pm, pd] = p.ymd.split('-').map(Number);
    return Date.UTC(py, pm - 1, pd, 0, p.minutes) - at;
  };
  const guess = wall - offset(wall);
  return new Date(wall - offset(guess));
}

/** The next `count` publishing times after `from` that are not in `taken` (ISO strings), oldest first. */
export function nextSlots(
  s: Pick<BlogSchedule, 'timeOfDay' | 'postsPerDay' | 'timezone'>,
  count: number,
  taken: Iterable<string> = [],
  from: Date = new Date(),
): string[] {
  const used = new Set([...taken].map((t) => Date.parse(t)));
  const times = publishTimes(s);
  const [y, m, d] = partsInTz(from, s.timezone).ymd.split('-').map(Number);
  const out: string[] = [];
  for (let day = 0; out.length < count && day < 3650; day++) {
    const ymd = new Date(Date.UTC(y, m - 1, d + day)).toISOString().slice(0, 10);
    for (const minutes of times) {
      const at = zonedTime(ymd, minutes, s.timezone);
      if (out.length >= count || at <= from || used.has(at.getTime())) continue;
      used.add(at.getTime());
      out.push(at.toISOString());
    }
  }
  return out;
}

/**
 * Whether a scheduled run should fire now. The external cron heartbeat may call
 * more often than the schedule; this self-gates so posts only go out as configured.
 */
export function isDue(s: BlogSchedule, now: Date = new Date()): boolean {
  if (!s.enabled) return false;
  if (s.mode === 'on_trigger') return true;

  const last = s.lastRunAt ? new Date(s.lastRunAt) : null;

  if (s.mode === 'interval') {
    if (!last) return true;
    return now.getTime() - last.getTime() >= Math.max(1, s.intervalHours) * 3600_000;
  }

  // daily / weekly
  const cur = partsInTz(now, s.timezone);
  if (cur.minutes < startMinutes(s)) return false; // not yet time today
  if (s.mode === 'weekly' && cur.weekday !== s.weekday) return false;

  // Already ran today (in the configured tz)? Then skip until the next cycle.
  if (last && partsInTz(last, s.timezone).ymd === cur.ymd) return false;

  return true;
}
