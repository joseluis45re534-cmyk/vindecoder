import { NextResponse } from 'next/server';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { getDb, type DB } from '@/db';
import { keywords } from '@/db/schema';

export const runtime = 'edge';

export async function GET(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ live: false, rows: [], counts: { queued: 0, drafting: 0, done: 0 } });

  const db = getDb(env as { DB: D1Database });
  // Candidates first (highest opportunity first) so a big discovery run can't
  // push the review list out of the window; counts come from the whole table.
  const [rows, grouped] = await Promise.all([
    db.select().from(keywords)
      .orderBy(sql`CASE WHEN ${keywords.status} = 'candidate' THEN 0 ELSE 1 END`, desc(keywords.priority), desc(keywords.created_at))
      .limit(500),
    db.select({ status: keywords.status, n: sql<number>`count(*)` }).from(keywords).groupBy(keywords.status),
  ]);
  const counts: Record<string, number> = {};
  for (const g of grouped) counts[g.status || 'queued'] = Number(g.n);
  return NextResponse.json({ live: true, rows, counts });
}

// Add one keyword or a bulk list (newline/comma separated). Skips duplicates.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { text?: string };
  const raw = String(body.text || '')
    .split(/[\n,]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => t.slice(0, 160));
  if (!raw.length) return NextResponse.json({ error: 'No keywords provided.' }, { status: 400 });

  // Dedupe within the input (case-insensitive).
  const seen = new Set<string>();
  const uniq = raw.filter((t) => {
    const k = t.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const db = getDb(env as { DB: D1Database });
  const existing = await db.select({ term: keywords.term }).from(keywords);
  const existingSet = new Set(existing.map((e) => e.term.toLowerCase()));
  const toAdd = uniq.filter((t) => !existingSet.has(t.toLowerCase()));

  if (toAdd.length) {
    await db
      .insert(keywords)
      .values(toAdd.map((term) => ({ id: crypto.randomUUID(), term, intent: 'informational' as const, status: 'queued' as const })))
      .onConflictDoNothing();
  }

  return NextResponse.json({ ok: true, added: toAdd.length, skipped: uniq.length - toAdd.length });
}

// D1 takes at most 100 bound values per query; each review statement binds the
// new status, the 'candidate' guard and its ids. "Approve all" over a 148-row
// competitor run sent them in one statement and failed (12 Dec 2026).
const REVIEW_SLICE = 90;
const MAX_REVIEW_IDS = 1000;

// Review discovered candidates: approve (→ queued, eligible for drafting) or
// reject (→ skipped). Accepts a single id or a list (bulk approve/reject). Only
// rows still waiting for review change, so a stale tab can't put a keyword
// that is being written, or already done, back in the queue.
export async function PATCH(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { id?: string; ids?: string[]; action?: string };
  const ids = [
    ...new Set([body.id, ...(Array.isArray(body.ids) ? body.ids : [])].filter((x): x is string => typeof x === 'string' && x.length > 0)),
  ];
  const action = body.action;
  if (!ids.length) return NextResponse.json({ error: 'id or ids required' }, { status: 400 });
  if (ids.length > MAX_REVIEW_IDS) return NextResponse.json({ error: `Review at most ${MAX_REVIEW_IDS} keywords at a time.` }, { status: 400 });
  if (action !== 'approve' && action !== 'reject') return NextResponse.json({ error: "action must be 'approve' or 'reject'" }, { status: 400 });

  const db = getDb(env as { DB: D1Database });
  const status = action === 'approve' ? ('queued' as const) : ('skipped' as const);
  const stmts = [];
  for (let i = 0; i < ids.length; i += REVIEW_SLICE) {
    stmts.push(
      db
        .update(keywords)
        .set({ status })
        .where(and(inArray(keywords.id, ids.slice(i, i + REVIEW_SLICE)), eq(keywords.status, 'candidate')))
        .returning({ id: keywords.id }),
    );
  }
  try {
    const results = (await db.batch(stmts as unknown as Parameters<DB['batch']>[0])) as unknown as unknown[][];
    const updated = results.reduce((n, rows) => n + (Array.isArray(rows) ? rows.length : 0), 0);
    return NextResponse.json({ ok: true, updated, requested: ids.length, status });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Could not save the review: ${msg}` }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const id = new URL(request.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const db = getDb(env as { DB: D1Database });
  await db.delete(keywords).where(eq(keywords.id, id));
  return NextResponse.json({ ok: true });
}
