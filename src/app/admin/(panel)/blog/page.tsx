import { requireAdminPage } from '@/lib/admin-page';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { loadPosts, type PostRow } from '@/lib/admin-data';
import { getEnv } from '@/lib/cf';
import { getBlogSchedule } from '@/lib/settings';
import { IMAGES_PER_POST } from '@/lib/blog-images';
import BlogStudio from '@/components/admin/BlogStudio';
import BlogAutomation from '@/components/admin/BlogAutomation';
import PostActions from '@/components/admin/PostActions';
import ScheduleAll from '@/components/admin/ScheduleAll';
import BlogReadiness from '@/components/admin/BlogReadiness';
import ImageLibrary from '@/components/admin/ImageLibrary';

export const runtime = 'edge';

const GROUPS: { state: PostRow['state']; title: string; when: string; empty: string }[] = [
  { state: 'review', title: 'In review', when: '', empty: 'Nothing waits for review.' },
  { state: 'scheduled', title: 'Scheduled', when: 'Goes live', empty: 'Nothing is scheduled.' },
  { state: 'live', title: 'Live', when: 'Published', empty: 'No post is live yet.' },
];

export default async function AdminBlogPage() {
  await requireAdminPage();
  const [{ rows, live }, sched] = await Promise.all([loadPosts(), getEnv().then(getBlogSchedule)]);
  const when = (iso: string | null) => {
    const d = new Date(iso || '');
    return Number.isNaN(d.getTime())
      ? '—'
      : d.toLocaleString('en-US', { timeZone: sched.timezone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };
  const inGroup = (state: PostRow['state']) => {
    const list = rows.filter((r) => r.state === state);
    // The calendar reads soonest first; the others newest first.
    return state === 'scheduled' ? list.sort((a, b) => ((a.at || '') < (b.at || '') ? -1 : 1)) : list;
  };
  const scheduled = inGroup('scheduled');
  const passing = inGroup('review').filter((r) => (r.quality_score ?? 0) >= sched.minQualityToPublish).reverse();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Blog automation</h2>
          <p className="text-slate-500 text-sm mt-1">
            Long-form articles (4,000+ words) from your keywords, checked by a quality gate and published on a calendar.
          </p>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${live ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
          {live ? 'Live (D1)' : 'Demo data'}
        </span>
      </div>

      <BlogReadiness />

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900">Posts</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {sched.postsPerDay} a day
              {scheduled.length > 0 && `. The calendar is full through ${when(scheduled[scheduled.length - 1].at)}`}. Times are {sched.timezone.replace('_', ' ')}.
            </p>
          </div>
          <Link href="/blog" className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1">
            View blog <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
        {GROUPS.map((g) => {
          const list = g.state === 'scheduled' ? scheduled : inGroup(g.state);
          return (
            <details key={g.state} open={g.state !== 'live' || list.length < 30} className="border-b border-slate-100 last:border-0">
              <summary className="px-5 py-3 cursor-pointer bg-slate-50 text-sm font-semibold text-slate-700">
                {g.title} ({list.length})
              </summary>
              {g.state === 'review' && passing.length > 0 && live && (
                <div className="px-5 pt-3">
                  <ScheduleAll ids={passing.map((p) => p.id)} minQuality={sched.minQualityToPublish} perDay={sched.postsPerDay} />
                </div>
              )}
              {!list.length ? (
                <p className="px-5 py-4 text-sm text-slate-400">{g.empty}</p>
              ) : (
                <div className="overflow-x-auto max-h-[36rem] overflow-y-auto">
                  <table className="w-full text-sm min-w-[860px]">
                    <thead className="text-slate-400 text-left text-xs">
                      <tr>
                        <th className="px-5 py-2 font-semibold">Title</th>
                        {g.when && <th className="px-3 py-2 font-semibold">{g.when}</th>}
                        <th className="px-3 py-2 font-semibold">Words</th>
                        <th className="px-3 py-2 font-semibold">Quality</th>
                        <th className="px-3 py-2 font-semibold">Pictures</th>
                        <th className="px-3 py-2 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {list.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50 align-top">
                          <td className="px-5 py-3">
                            <span className="font-medium text-slate-900">{p.title}</span>
                            <span className="block text-xs text-slate-400 mt-0.5">
                              {p.keyword || p.slug}
                              {p.reviewed_by ? ' · reviewed by an editor' : ''}
                            </span>
                          </td>
                          {g.when && <td className="px-3 py-3 text-slate-600 whitespace-nowrap">{when(p.at)}</td>}
                          <td className="px-3 py-3 text-slate-600">{p.words ? `~${(Math.round(p.words / 100) * 100).toLocaleString('en-US')}` : '—'}</td>
                          <td className="px-3 py-3 text-slate-600">{p.quality_score != null ? `${p.quality_score}/100` : '—'}</td>
                          <td className="px-3 py-3 text-slate-600 whitespace-nowrap" title={p.briefs ? 'The missing ones are added automatically' : undefined}>
                            {p.pictures} of {IMAGES_PER_POST}
                          </td>
                          <td className="px-3 py-3">
                            <PostActions id={p.id} slug={p.slug} state={p.state} live={live} pictures={p.pictures} briefs={p.briefs} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </details>
          );
        })}
      </div>

      <BlogAutomation />

      <BlogStudio />

      <ImageLibrary />

      <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5 text-sm text-amber-900">
        <p className="font-bold mb-1">On automation &amp; AI content</p>
        <p>
          Posts are disclosed as AI-assisted, and anything below your quality threshold waits in <strong>in review</strong>. The gate
          checks length, structure, sources and banned claims; it cannot tell whether every sentence is right, so read posts before
          they go live when you can. Google&apos;s scaled-content policy targets sites that publish many unreviewed pages mainly to
          rank: if Search Console shows posts crawled but not indexed, slow the pace down and improve the ones you have.
        </p>
      </div>
    </div>
  );
}
