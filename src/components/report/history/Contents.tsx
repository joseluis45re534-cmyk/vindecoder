'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Section } from '@/lib/history-model';
import { Mark } from '@/components/report/history/parts';

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary';

/** The status of a section. "For information" is a paler mark, so the ones that matter stand out. */
const SectionMark = ({ tone }: { tone: Section['tone'] }) => <span className={`flex ${tone === 'info' ? 'opacity-35' : ''}`}><Mark tone={tone} size="h-4 w-4" /></span>;

/** The section that is being read: the first one that reaches into the upper part of the window. */
function useCurrent(ids: string): string {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    const all = ids.split(' ');
    const seen = new Set<string>();
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) seen.add(e.target.id);
        else seen.delete(e.target.id);
      }
      const first = all.find((id) => seen.has(id));
      if (first) setCurrent(first);
      else if ((document.getElementById(all[0])?.getBoundingClientRect().top ?? 0) > 0) setCurrent(''); // above the first one
    }, { rootMargin: '-200px 0px -55% 0px' }); // a link stops a section 80 px from the top, or 184 px while the cookie banner is open
    for (const id of all) {
      const el = document.getElementById(id);
      if (el) watch.observe(el);
    }
    return () => watch.disconnect();
  }, [ids]);
  return current;
}

/** Beside the report on a wide screen. */
export function SideContents({ sections }: { sections: Section[] }) {
  const current = useCurrent(sections.map((s) => `report-${s.id}`).join(' '));
  const list = useRef<HTMLOListElement>(null);

  // A long list scrolls by itself: keep the current line in sight.
  useEffect(() => {
    const [box, link] = [list.current, list.current?.querySelector<HTMLElement>('[aria-current]')];
    if (!box || !link) return;
    const [b, l] = [box.getBoundingClientRect(), link.getBoundingClientRect()];
    if (l.top < b.top) box.scrollTop -= b.top - l.top + 40;
    else if (l.bottom > b.bottom) box.scrollTop += l.bottom - b.bottom + 40;
  }, [current]);

  return (
    <nav aria-label="Contents of the report" className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] flex-col self-start lg:flex">
      <p className="px-3 pb-2 text-sm font-bold text-slate-900">In this report</p>
      <ol ref={list} className="min-h-0 space-y-0.5 overflow-y-auto overscroll-contain p-1 -m-1">
        {sections.map((s) => {
          const on = current === `report-${s.id}`;
          return (
            <li key={s.id}>
              <a
                href={`#report-${s.id}`}
                aria-current={on ? 'true' : undefined}
                className={`relative flex flex-row-reverse items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm leading-snug transition-colors pointer-coarse:py-2.5 ${FOCUS} ${on ? 'bg-white font-bold text-slate-900 shadow-sm ring-1 ring-slate-200' : 'font-medium text-slate-600 hover:bg-white hover:text-slate-900'}`}
              >
                <SectionMark tone={s.tone} />
                <span className="line-clamp-3 min-w-0">{s.title}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Above the report on a phone or tablet: folded, and it scrolls away with the page. */
export function TopContents({ sections }: { sections: Section[] }) {
  return (
    <details className="group rounded-3xl border border-slate-200/70 bg-white shadow-sm lg:hidden">
      <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-3xl px-5 font-bold text-slate-900 sm:px-7 [&::-webkit-details-marker]:hidden ${FOCUS}`}>
        <span>Contents <span className="font-medium text-slate-500">({sections.length} sections)</span></span>
        <ChevronDown className="h-5 w-5 text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
      </summary>
      <nav aria-label="Contents of the report" className="border-t border-slate-100 px-2 py-2 sm:px-4">
        <ol className="sm:grid sm:grid-cols-2">
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#report-${s.id}`} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 ${FOCUS}`}>
                <SectionMark tone={s.tone} /> {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}
