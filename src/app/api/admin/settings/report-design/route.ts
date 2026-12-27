import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getEnv } from '@/lib/cf';
import { ownReportPdf, tryOwnReport } from '@/lib/own-report';
import { getReportDesign, setReportDesign } from '@/lib/settings';
import { shortError } from '@/lib/short-error';

export const runtime = 'edge';

// Our own PDF of the report that was bought last, to look at before customers get it. Opening a
// bought report again is free.
export async function GET(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const trial = await tryOwnReport(env);
    if (!trial.history) return NextResponse.json({ error: trial.message }, { status: 409 });
    return new Response((await ownReportPdf(trial.history)) as unknown as BodyInit, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `inline; filename="carvinlookup-${trial.history.vin}.pdf"`,
        'cache-control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('[report-design] our PDF of the last report failed:', shortError(err));
    return NextResponse.json({ error: 'Our PDF could not be made just now. Please try again.' }, { status: 503 });
  }
}

// POST { design: 'original' | 'own' }. Ours is tried on a real report first, when there is one.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { design } = (await request.json().catch(() => ({}))) as { design?: string };
  if (design !== 'original' && design !== 'own') return NextResponse.json({ error: 'Unknown request' }, { status: 400 });

  let message = "Customers now see ClearVin's original report again.";
  if (design === 'own') {
    const trial = await tryOwnReport(env);
    if (trial.tested && !trial.history) return NextResponse.json({ error: `Not switched. ${trial.message}` }, { status: 409 });
    message = `Customers now see our own report. ${trial.message}`;
  }
  if (!(await setReportDesign(env, design))) return NextResponse.json({ error: 'Could not save the setting.' }, { status: 503 });
  return NextResponse.json({ message, design: await getReportDesign(env) });
}
