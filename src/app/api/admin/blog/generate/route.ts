import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { generatePost, type SearchIntent } from '@/lib/content-pipeline';
import { writerStatus } from '@/lib/ai-writer';
import { illustrateDraft, imagesStatus, neuronsPerImage } from '@/lib/blog-images';
import { addNeurons, drawsLeftToday } from '@/lib/blog-image-queue';
import { loadLibrary } from '@/lib/image-library';
import { longJson } from '@/lib/long-response';

export const runtime = 'edge';

// Content studio: write one draft for a keyword and return it for human review
// (never auto-published from here). Pictures are drawn now, as far as today's
// budget goes, so the reviewer sees the real thing; the remaining briefs come
// back in `images` and join the picture queue when the draft is saved.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const writer = writerStatus(env);
  if (!writer.configured) return NextResponse.json({ error: writer.problem, configured: false }, { status: 503 });

  const body = (await request.json().catch(() => ({}))) as { keyword?: string; intent?: string };
  const keyword = (body.keyword || '').trim().slice(0, 160);
  if (!keyword) return NextResponse.json({ error: 'keyword is required' }, { status: 400 });

  return longJson(async () => {
    const library = await loadLibrary(env);
    const post = await generatePost(env, keyword, (body.intent as SearchIntent) || 'informational', library);
    const maxDraws = env.DB ? await drawsLeftToday(env) : undefined;
    const art = await illustrateDraft(env, { body: post.body, plans: post.images, baseName: post.slug, library, maxDraws });
    if (env.DB) await addNeurons(env, art.drawn * neuronsPerImage(imagesStatus(env).model));
    const later = art.pending.length - art.errors.length;
    return {
      status: 'draft',
      post: {
        ...post,
        body: art.body,
        coverImage: art.coverImage,
        images: art.pending,
        imageNotes: [
          ...art.errors,
          ...(later > 0 ? [`${later} more ${later === 1 ? 'picture follows' : 'pictures follow'} after you save: today's picture budget is used up.`] : []),
        ],
      },
    };
  });
}
