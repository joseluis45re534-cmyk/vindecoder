import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { sendDue } from '@/lib/followups';

export const runtime = 'edge';

// Sends the follow-up emails that are due (src/lib/followups.ts). The workers/blog-cron Worker calls
// it every hour with `Authorization: Bearer $CRON_SECRET`. Apart from /api/cron/blog, because that
// one already needs most of the 50 database queries a request may make on D1's Free plan.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!env.CRON_SECRET || request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!env.DB) return NextResponse.json({ error: 'D1 not bound' }, { status: 503 });
  return NextResponse.json(await sendDue(env));
}
