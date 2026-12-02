import { getEnv } from '@/lib/cf';
import { IMAGE_PATH, isLowQualityModel } from '@/lib/blog-images';
import { listLibrary } from '@/lib/image-library';
import ReuseToggle from '@/components/admin/ReuseToggle';

const SHOWN = 48;

// Server component: every illustration we have drawn. New posts check this
// library first and only draw a scene it doesn't have.
export default async function ImageLibrary() {
  const env = await getEnv();
  if (!env.BLOG_IMAGES || !env.DB) return null;
  let images: Awaited<ReturnType<typeof listLibrary>>;
  try {
    images = await listLibrary(env);
  } catch (err) {
    console.error('Image library panel:', err);
    return (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 text-sm text-red-700">
        The image library could not be read. Reload the page to try again.
      </div>
    );
  }
  const reusable = images.filter((i) => i.reusable).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <h3 className="font-bold text-slate-900">Image library</h3>
      <p className="text-sm text-slate-500 mt-1 mb-5">
        {images.length} {images.length === 1 ? 'picture' : 'pictures'}, {reusable} available for new posts. A new post reuses a
        picture when it fits the text and draws only what is missing. Each one appears in at most 3 posts, and a cover is
        never repeated as another cover.
      </p>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {images.slice(0, SHOWN).map((i) => (
          <figure key={i.file} className={i.reusable ? '' : 'opacity-60'}>
            <a href={`${IMAGE_PATH}${i.file}`} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${IMAGE_PATH}${i.file}`}
                alt={i.alt}
                loading="lazy"
                className="w-full aspect-video object-cover rounded-lg bg-slate-100 border border-slate-100"
              />
            </a>
            <figcaption className="mt-1.5 text-xs text-slate-600">
              <span className="line-clamp-2">{i.alt || i.file}</span>
              <span className="mt-1 flex items-center justify-between gap-2 text-slate-400">
                {i.uses ? `In ${i.uses} ${i.uses === 1 ? 'post' : 'posts'}${i.isCover ? ' (cover)' : ''}` : 'Not used yet'}
                {isLowQualityModel(i.model) ? (
                  <span>Old model, not reused</span>
                ) : (
                  <ReuseToggle file={i.file} reusable={i.reusable} />
                )}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      {images.length > SHOWN && <p className="text-xs text-slate-400 mt-4">Showing the newest {SHOWN}.</p>}
    </div>
  );
}
