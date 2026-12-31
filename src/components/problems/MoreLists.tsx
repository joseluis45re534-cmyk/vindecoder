import Link from 'next/link';
import { PROBLEM_LISTS } from '@/lib/problem-pages';

/** The other lists of used-car problems, at the foot of each of them. `current` is the page's own path. */
export function MoreLists({ current, className }: { current: string; className?: string }) {
  return (
    <nav aria-label="More lists" className={className}>
      <h2 className="text-2xl font-extrabold text-slate-900 mb-4">More lists for used-car buyers</h2>
      <ul className="flex flex-wrap gap-2.5">
        {PROBLEM_LISTS.filter((l) => l.href !== current).map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="inline-block bg-white border border-slate-200 rounded-full px-4 py-2 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
            >
              {l.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
