import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { heartbeat } from '@/lib/blog-runner';
import { longJson } from '@/lib/long-response';

export const runtime = 'edge';

// Blog automation heartbeat. The workers/blog-cron Worker calls it every hour with
// `Authorization: Bearer $CRON_SECRET`. Each call writes at most one article of the
// current run (the schedule in /admin/blog decides when a run starts and how many
// drafts it has) and adds pictures inside the daily budget. Append ?force=1 to
// start a run right now.
export async function POST(request: Request) {
  const env = await getEnv();

  const auth = request.headers.get('authorization') || '';
  if (!env.CRON_SECRET || auth !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!env.DB) return NextResponse.json({ error: 'D1 not bound' }, { status: 503 });

  const force = new URL(request.url).searchParams.get('force') === '1';
  return longJson(() => heartbeat(env, { force }));
}
