import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { getDb } from '@/db';
import { events } from '@/db/schema';
import { allowRequestAtomic } from '@/lib/rate-limit';
import { clientIp, ipBucket } from '@/lib/ip';
import { shortError } from '@/lib/short-error';
import type { TrackEvent } from '@/lib/track';

export const runtime = 'edge';

// The events our own pages send (src/lib/track.ts). Anyone can call this address, so
// nothing else is stored, texts are cut, and one visitor can write only so many rows an
// hour: D1's Free plan stops every write on the site, orders included, once the day's
// allowance is used up.
const NAMES: Record<TrackEvent, true> = { pageview: true, vin_search: true, checkout_started: true, purchase: true };
const PER_HOUR = 200;

const text = (v: unknown, max: number) => (typeof v === 'string' && v ? v.slice(0, max) : null);

function smallMeta(v: unknown): unknown {
  return v && typeof v === 'object' && JSON.stringify(v).length <= 1000 ? v : null;
}

// First-party analytics: store privacy-friendly events (no cookies, no PII).
export async function POST(request: Request) {
  const env = await getEnv();
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;

  if (typeof body.name !== 'string' || !Object.hasOwn(NAMES, body.name)) {
    return NextResponse.json({ error: 'unknown event' }, { status: 400 });
  }

  // Best-effort write; never block the client on analytics.
  try {
    if (env.DB) {
      if (!(await allowRequestAtomic(env, 'track', ipBucket(clientIp(request)), PER_HOUR))) {
        return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
      }
      const db = getDb(env as { DB: D1Database });
      const country = request.headers.get('cf-ipcountry') || null;
      await db.insert(events).values({
        id: crypto.randomUUID(),
        name: body.name,
        path: text(body.path, 300),
        referrer: text(body.referrer, 300)?.replace(/\bcs_(?:live|test)_\w+/g, '') ?? null, // it opens a paid report
        country,
        meta: smallMeta(body.meta),
      });
    }
  } catch (err) {
    console.error('track error:', shortError(err));
  }

  return NextResponse.json({ ok: true });
}
