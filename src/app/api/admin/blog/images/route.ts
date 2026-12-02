import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { requireAdmin } from '@/lib/auth';
import { setReusable } from '@/lib/image-library';

export const runtime = 'edge';

// Allow or stop reuse of one stored blog picture in future posts. Nothing is
// deleted: posts already showing it keep it.
export async function PATCH(request: Request) {
  const env = await getEnv();
  if (!(await requireAdmin(request, env))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { file?: string; reusable?: boolean };
  if (!body.file || typeof body.reusable !== 'boolean') {
    return NextResponse.json({ error: 'file and reusable (true | false) are required' }, { status: 400 });
  }
  try {
    if (!(await setReusable(env, body.file, body.reusable))) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, file: body.file, reusable: body.reusable });
  } catch (err) {
    return NextResponse.json({ error: String(err instanceof Error ? err.message : err) }, { status: 500 });
  }
}
