import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { discoverCompetitorKeywords, discoverKeywords } from '@/lib/keyword-discovery';
import { getCompetitorDomains } from '@/lib/settings';

export const runtime = 'edge';

// Scheduled keyword discovery. Called weekly by the workers/blog-cron Worker with
// `Authorization: Bearer <CRON_SECRET>`. Mines all category clusters, then the
// saved competitor domains (if any), and stores new terms as review candidates.
export async function POST(request: Request) {
  const env = await getEnv();
  const auth = request.headers.get('authorization') || '';
  if (!env.CRON_SECRET || auth !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);
  const minVolume = Number(url.searchParams.get('minVolume')) || undefined;
  const maxDifficulty = Number(url.searchParams.get('maxDifficulty')) || undefined;

  try {
    const summary = await discoverKeywords(env, { minVolume, maxDifficulty });
    const domains = await getCompetitorDomains(env);
    const competitors = domains.length
      ? await discoverCompetitorKeywords(env, { domains, minVolume, maxDifficulty })
      : null;
    return NextResponse.json({ ok: true, ...summary, competitors });
  } catch (err) {
    console.error('[cron/keywords] failed:', err);
    return NextResponse.json({ error: 'Discovery failed' }, { status: 500 });
  }
}
