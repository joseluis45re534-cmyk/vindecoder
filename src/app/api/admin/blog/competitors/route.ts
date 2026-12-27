import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { getCompetitorDomains, readSettingOrThrow, setCompetitorDomains } from '@/lib/settings';
import { MAX_COMPETITORS, parseDomainList } from '@/lib/competitor-keywords';

export const runtime = 'edge';

// Saved competitor domains for keyword discovery (D1 settings "blog_competitors").
export async function GET(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json({ domains: await getCompetitorDomains(env, readSettingOrThrow), max: MAX_COMPETITORS });
  } catch {
    return NextResponse.json({ error: "The database didn't answer. Please reload the page." }, { status: 503 });
  }
}

// Replace the saved list. Body: { domains: string[] } or { text: "a.com, b.com" }.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { domains?: unknown; text?: unknown };
  const input = Array.isArray(body.domains) ? body.domains.map(String) : String(body.text ?? '');
  const { domains, rejected } = parseDomainList(input);
  if (domains.length > MAX_COMPETITORS) {
    return NextResponse.json({ error: `Up to ${MAX_COMPETITORS} competitor domains.`, rejected }, { status: 400 });
  }
  if (!(await setCompetitorDomains(env, domains))) {
    return NextResponse.json({ error: 'Could not save competitors.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, domains, rejected });
}
