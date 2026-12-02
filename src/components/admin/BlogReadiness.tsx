import { and, eq, gt, lte, sql } from 'drizzle-orm';
import { CheckCircle2, Circle } from 'lucide-react';
import { getEnv } from '@/lib/cf';
import { getDb } from '@/db';
import { keywords, posts } from '@/db/schema';
import { getBlogSchedule } from '@/lib/settings';
import { writerStatus } from '@/lib/ai-writer';
import { imagesStatus } from '@/lib/blog-images';

// Server component: a checklist of what the blog pipeline needs before it can
// publish anything. Shows only yes/no and counts — never a secret's value.
export default async function BlogReadiness() {
  const env = await getEnv();
  let queued = 0;
  let candidates = 0;
  let published = 0;
  let scheduled = 0;
  let scheduleOn = false;
  if (env.DB) {
    try {
      const db = getDb(env as { DB: D1Database });
      const count = sql<number>`count(*)`;
      const now = new Date().toISOString();
      const [[q], [c], [p], [f], sched] = await Promise.all([
        db.select({ n: count }).from(keywords).where(eq(keywords.status, 'queued')),
        db.select({ n: count }).from(keywords).where(eq(keywords.status, 'candidate')),
        db.select({ n: count }).from(posts).where(and(eq(posts.status, 'published'), lte(posts.published_at, now))),
        db.select({ n: count }).from(posts).where(and(eq(posts.status, 'published'), gt(posts.published_at, now))),
        getBlogSchedule(env),
      ]);
      queued = Number(q?.n ?? 0);
      candidates = Number(c?.n ?? 0);
      published = Number(p?.n ?? 0);
      scheduled = Number(f?.n ?? 0);
      scheduleOn = sched.enabled;
    } catch {
      /* show the secret checks even if a count fails */
    }
  }

  const writer = writerStatus(env);
  const images = imagesStatus(env);
  const steps: { done: boolean; label: string; fix: string }[] = [
    {
      done: writer.configured,
      label: writer.configured ? `Writer AI: ${writer.label}` : 'Writer AI key (OPENAI_API_KEY or ANTHROPIC_API_KEY)',
      fix: `Writes the drafts. ${writer.problem || ''}`.trim(),
    },
    {
      done: images.configured,
      label: images.configured ? `Images: ${images.model}` : 'Image bindings (AI + BLOG_IMAGES)',
      fix: images.configured
        ? 'Adds a cover and two in-article illustrations per post, inside the daily picture budget.'
        : `Optional — posts publish without images. ${images.problem || ''}`.trim(),
    },
    {
      done: Boolean(env.DATAFORSEO_LOGIN && env.DATAFORSEO_PASSWORD),
      label: 'DATAFORSEO_LOGIN + DATAFORSEO_PASSWORD secrets',
      fix: 'Finds keywords. Add both on the Cloudflare Pages project, then redeploy.',
    },
    {
      done: Boolean(env.CRON_SECRET),
      label: 'CRON_SECRET secret',
      fix: 'Lets the scheduler call the site. Use the same value when deploying workers/blog-cron.',
    },
    {
      done: queued + candidates > 0,
      label: `Keyword backlog (${queued} approved, ${candidates} waiting for approval)`,
      fix: 'Run keyword discovery below, or add keywords by hand, then approve the ones you want.',
    },
    {
      done: scheduleOn,
      label: 'Schedule enabled',
      fix: 'Turn the schedule on below. The workers/blog-cron Worker must be deployed for it to fire.',
    },
    {
      done: published > 0,
      label: `Live posts (${published})${scheduled ? `, ${scheduled} scheduled` : ''}`,
      fix: 'Click "Write now" or draft one in the studio, read it, and publish. /blog shows in Google once a post is live.',
    },
  ];
  const ready = steps.filter((s) => s.done).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-slate-900">Setup checklist</h3>
        <span className="text-xs font-semibold text-slate-500">
          {ready}/{steps.length} done
        </span>
      </div>
      <ul className="space-y-3">
        {steps.map((s) => (
          <li key={s.label} className="flex gap-3">
            {s.done ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <p className={`text-sm font-semibold ${s.done ? 'text-slate-700' : 'text-slate-900'}`}>
                {s.label} <span className="sr-only">{s.done ? '(done)' : '(to do)'}</span>
              </p>
              {!s.done && <p className="text-xs text-slate-500 mt-0.5">{s.fix}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
