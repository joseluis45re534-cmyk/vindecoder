import { getEnv } from '@/lib/cf';
import { isBlogImageFile } from '@/lib/blog-images';

export const runtime = 'edge';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

// Serves blog illustrations from R2 (bucket carvinlookup-blog-images, binding
// BLOG_IMAGES). File names are random per image and never reused, so they are
// cached for a year.
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!isBlogImageFile(file)) return new Response('Not found', { status: 404 });

  const env = await getEnv();
  const bucket = env.BLOG_IMAGES;
  if (!bucket) return new Response('Images are not configured', { status: 503, headers: { 'cache-control': 'no-store' } });

  const obj = await bucket.get(file);
  if (!obj) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });

  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || TYPES[file.split('.').pop() || ''] || 'application/octet-stream',
      'cache-control': 'public, max-age=31536000, immutable',
      etag: obj.httpEtag,
      'x-content-type-options': 'nosniff',
    },
  });
}
