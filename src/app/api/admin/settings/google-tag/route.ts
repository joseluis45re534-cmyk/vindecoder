import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { GOOGLE_TAG_MAX_CHARS, parseGoogleTag } from '@/lib/google-tag';
import { setGoogleTag } from '@/lib/settings';

export const runtime = 'edge';

// POST { html }: saves the Google tag pasted in admin → Settings. An empty box turns it off.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { html?: unknown } | null;
  if (typeof body?.html !== 'string') return NextResponse.json({ error: 'Unknown request' }, { status: 400 });

  const html = body.html.trim();
  if (!html) {
    if (!(await setGoogleTag(env, null))) return NextResponse.json({ error: 'Could not save the setting.' }, { status: 503 });
    return NextResponse.json({ ok: true, ids: [], message: 'Google tag removed. Pages stop loading it within 5 minutes.' });
  }
  if (html.length > GOOGLE_TAG_MAX_CHARS) {
    return NextResponse.json({ error: 'That is much longer than a Google tag. Paste only the code Google gives you.' }, { status: 400 });
  }
  const { ids, error } = parseGoogleTag(html);
  if (error) return NextResponse.json({ error }, { status: 400 });
  const savedAt = new Date().toISOString();
  if (!(await setGoogleTag(env, { html, ids, savedAt }))) return NextResponse.json({ error: 'Could not save the setting.' }, { status: 503 });
  return NextResponse.json({ ok: true, ids, savedAt, message: `Saved. Every page loads Google tag ${ids.join(', ')} within 5 minutes.` });
}
