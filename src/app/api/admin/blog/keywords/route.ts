import { NextResponse } from 'next/server';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/db';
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

// Review discovered candidates: approve (→ queued, eligible for drafting) or
// reject (→ skipped). Accepts a single id or a list (bulk approve/reject).
export async function PATCH(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { id?: string; ids?: string[]; action?: string };
  const ids = [body.id, ...(body.ids || [])].filter((x): x is string => !!x);
  const action = body.action;
  if (!ids.length) return NextResponse.json({ error: 'id or ids required' }, { status: 400 });
  if (action !== 'approve' && action !== 'reject') return NextResponse.json({ error: "action must be 'approve' or 'reject'" }, { status: 400 });

  const db = getDb(env as { DB: D1Database });
  const status = action === 'approve' ? ('queued' as const) : ('skipped' as const);
  await db.update(keywords).set({ status }).where(inArray(keywords.id, ids));
  return NextResponse.json({ ok: true, updated: ids.length, status });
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
