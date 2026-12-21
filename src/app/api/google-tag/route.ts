import { NextResponse } from 'next/server';
import { getEnv } from '@/lib/cf';
import { getGoogleTag } from '@/lib/settings';

export const runtime = 'edge';

// The Google tag IDs the pages load (set in admin → Settings → Google tag). Public by
// nature: every visitor's browser gets them anyway. Never the pasted HTML. Browsers keep
// the answer for 5 minutes, so a change in the admin panel reaches visitors within that time.
export async function GET() {
  const tag = await getGoogleTag(await getEnv());
  return NextResponse.json({ ids: tag?.ids ?? [] }, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
