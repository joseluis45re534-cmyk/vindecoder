import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { heartbeat } from '@/lib/blog-runner';
import { longJson } from '@/lib/long-response';
import { catchUpOrderEmails } from '@/lib/order-email';
import { catchUpAffiliateSales, catchUpRefunds } from '@/lib/packs';

export const runtime = 'edge';

// Blog automation heartbeat. The workers/blog-cron Worker calls it every hour with
// `Authorization: Bearer $CRON_SECRET`. Each call writes at most one article of the
// current run (the schedule in /admin/blog decides when a run starts and how many
// drafts it has) and adds pictures inside the daily budget. Append ?force=1 to
// start a run right now.
//
// It is the site's only hourly run, so it first sends the emails of new orders that
// didn't go out (20 seconds at most) and adds affiliates' sales, refunds and
// disputes that Stripe's webhook missed.
export async function POST(request: Request) {
  const env = await getEnv();

  const auth = request.headers.get('authorization') || '';
  if (!env.CRON_SECRET || auth !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!env.DB) return NextResponse.json({ error: 'D1 not bound' }, { status: 503 });

  const force = new URL(request.url).searchParams.get('force') === '1';
  return longJson(async () => {
    const affiliateSales = await catchUpAffiliateSales(env); // none of the three throws
    const refunds = await catchUpRefunds(env);
    const orderEmails = await catchUpOrderEmails(env);
    // D1's Free plan allows 50 queries per request: with order emails due, fewer posts get their pictures.
    return { affiliateSales, refunds, orderEmails, ...(await heartbeat(env, { force, posts: orderEmails.due || affiliateSales.added || refunds.seen ? 2 : undefined })) };
  });
}
