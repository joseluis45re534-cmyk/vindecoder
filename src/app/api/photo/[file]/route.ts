import { PHOTO_AGENT, photoSource } from '@/lib/report-photo';

export const runtime = 'edge';

// A photo of a vehicle report, passed on from the data provider's picture server. Only names
// made by photoPath() lead anywhere, so this can't be used to fetch other addresses. A photo
// never changes, so the browser may keep it for a year.
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const source = photoSource((await params).file);
  if (!source) return new Response('Not found', { status: 404 });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(source, { signal: ctrl.signal, headers: { Accept: 'image/jpeg', 'User-Agent': PHOTO_AGENT } });
    if (res.ok && /^image\//i.test(res.headers.get('content-type') || '')) {
      return new Response(res.body, {
        headers: {
          'content-type': 'image/jpeg',
          'cache-control': 'public, max-age=31536000, immutable',
          'x-content-type-options': 'nosniff',
          'x-robots-tag': 'noindex',
        },
      });
    }
    await res.body?.cancel();
    if (res.status === 404) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=3600' } });
    console.warn('[photo] the picture server answered', res.status);
  } catch (err) {
    console.warn('[photo] the picture server did not answer:', err instanceof Error ? err.name : err);
  } finally {
    clearTimeout(timer);
  }
  // It may turn away our server but not a visitor's browser: a customer who paid sees the photo.
  return new Response(null, { status: 302, headers: { location: source, 'cache-control': 'no-store' } });
}
