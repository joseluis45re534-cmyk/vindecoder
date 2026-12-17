import { NextResponse } from 'next/server';
import { getDb, type Env } from '@/db';
import { clearvinReports } from '@/db/schema';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { testConnection } from '@/lib/clearvin';
import { getReportProvider, setReportProvider } from '@/lib/settings';

export const runtime = 'edge';

/** Signs in to ClearVin from this server (ClearVin only answers registered IP addresses)
 *  and checks that bought reports can be recorded. Orders nothing. */
async function readiness(env: Partial<Env>): Promise<{ ok: boolean; message: string }> {
  if (!env.DB) return { ok: false, message: 'The database is not connected.' };
  try {
    await getDb(env as Env).select({ ref: clearvinReports.order_ref }).from(clearvinReports).limit(1);
  } catch {
    return { ok: false, message: 'The clearvin_reports table is missing. Apply migration 0005_clearvin_reports first.' };
  }
  return testConnection(env);
}

// POST { action: 'test' } or { action: 'use', provider: 'vincheck' | 'clearvin' }.
// Switching to ClearVin runs the test first, so a broken setup can't reach customers.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { action?: string; provider?: string };

  if (body.action === 'test') return NextResponse.json(await readiness(env));
  if (body.action !== 'use' || (body.provider !== 'vincheck' && body.provider !== 'clearvin')) {
    return NextResponse.json({ error: 'Unknown request' }, { status: 400 });
  }

  let message = 'Previews and new reports now come from VinCheck. Customers keep the ClearVin reports they have.';
  if (body.provider === 'clearvin') {
    const check = await readiness(env);
    if (!check.ok) return NextResponse.json({ error: `Not switched. ${check.message}` }, { status: 409 });
    message = `${check.message} Previews and new reports now come from ClearVin.`;
  }
  if (!(await setReportProvider(env, body.provider))) return NextResponse.json({ error: 'Could not save the setting.' }, { status: 503 });
  return NextResponse.json({ ok: true, message, provider: await getReportProvider(env) });
}
