import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { discoverCompetitorKeywords } from '@/lib/keyword-discovery';
import { getCompetitorDomains } from '@/lib/settings';
import { parseDomainList } from '@/lib/competitor-keywords';

export const runtime = 'edge';

// Admin-triggered competitor keyword mining: the Google terms each competitor
// domain ranks for (DataForSEO Labs), stored as review `candidate`s.
// Body: { domains?: string[] (defaults to the saved list), minVolume?, maxDifficulty?, maxPosition?, onTopicOnly? }
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    domains?: unknown;
    minVolume?: unknown;
    maxDifficulty?: unknown;
    maxPosition?: unknown;
    onTopicOnly?: unknown;
  };
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
  const domains = Array.isArray(body.domains) && body.domains.length
    ? parseDomainList(body.domains.map(String)).domains
    : await getCompetitorDomains(env);

  const summary = await discoverCompetitorKeywords(env, {
    domains,
    minVolume: n(body.minVolume),
    maxDifficulty: n(body.maxDifficulty),
    maxPosition: n(body.maxPosition),
    onTopicOnly: typeof body.onTopicOnly === 'boolean' ? body.onTopicOnly : undefined,
  });

  if (!summary.configured) {
    return NextResponse.json({ ...summary, error: 'DataForSEO not configured — add DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD as secrets on the Cloudflare Pages project, then redeploy.' }, { status: 503 });
  }
  if (!domains.length) return NextResponse.json({ ...summary, error: summary.errors[0] }, { status: 400 });
  // Terms were found but none could be saved — that's a failure, not "0 new".
  if (summary.candidates > 0 && summary.inserted === 0 && summary.errors.length) {
    return NextResponse.json({ ...summary, error: summary.errors[summary.errors.length - 1] }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...summary });
}
