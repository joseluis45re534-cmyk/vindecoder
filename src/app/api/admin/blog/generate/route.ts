import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { verifySession, COOKIE_NAME, adminSecret } from '@/lib/auth';
import { generatePost } from '@/lib/content-pipeline';
import { writerStatus } from '@/lib/ai-writer';
import { illustrateDraft } from '@/lib/blog-images';
import { loadLibrary } from '@/lib/image-library';

export const runtime = 'edge';

function cookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return undefined;
}

export async function POST(request: Request) {
  const env = await getEnv();

  // Guard: admin session required (this lives under /api, not /admin).
  const ok = await verifySession(cookie(request, COOKIE_NAME), adminSecret(env));
  if (!ok) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const writer = writerStatus(env);
  if (!writer.configured) {
    return NextResponse.json({ error: writer.problem, configured: false }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as { keyword?: string; intent?: string };
  if (!body.keyword) return NextResponse.json({ error: 'keyword is required' }, { status: 400 });

  try {
    const library = await loadLibrary(env);
    const post = await generatePost(
      env,
      body.keyword,
      (body.intent as 'informational') || 'informational',
      library
    );
    // Illustrations are drawn now (and stored) so the reviewer sees the real
    // thing; a failed image leaves the draft without it, with the reason.
    const art = await illustrateDraft(env, { body: post.body, plans: post.images, baseName: post.slug, library });
    // Drafts are returned for human review — never auto-published from here.
    return NextResponse.json({
      post: { ...post, body: art.body, coverImage: art.coverImage, imageNotes: art.errors },
      status: 'draft',
    });
  } catch (err) {
    console.error('Blog generation error:', err);
    return NextResponse.json({ error: String(err instanceof Error ? err.message : err) }, { status: 500 });
  }
}
