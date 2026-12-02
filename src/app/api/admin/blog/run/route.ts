import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { draftNext } from '@/lib/blog-runner';
import { writerStatus } from '@/lib/ai-writer';
import { longJson } from '@/lib/long-response';

export const runtime = 'edge';

// "Write now": one article from the keyword backlog, whatever the schedule says
// (auto-publish and the quality threshold still apply). It takes a few minutes, so
// the panel calls this once per article; `draft` is null when no keyword is queued.
export async function POST(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const writer = writerStatus(env);
  if (!writer.configured) return NextResponse.json({ error: writer.problem }, { status: 503 });
  if (!env.DB) return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });

  return longJson(async () => ({ ok: true, draft: await draftNext(env) }));
}
