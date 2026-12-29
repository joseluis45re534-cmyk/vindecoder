'use client';

import { useState } from 'react';

/** One value per day as bars. The line above names the day under the pointer, or the total. */
export default function DayBars({ title, days, total }: { title: string; days: { day: string; value: number; label: string }[]; total: string }) {
    const [at, setAt] = useState<number | null>(null);
    const most = Math.max(1, ...days.map((d) => d.value));
    const on = at === null ? null : days[at];
    return (
        <figure onMouseLeave={() => setAt(null)}>
            <figcaption className="flex items-baseline justify-between gap-3 mb-3">
                <span className="text-sm font-semibold text-slate-700">{title}</span>
                <span className="text-sm text-slate-600 tabular-nums">{on ? `${on.day}: ${on.label}` : `Total: ${total}`}</span>
            </figcaption>
            <div className="flex items-end gap-0.5 h-28 border-b border-slate-300" aria-hidden="true">
                {days.map((d, i) => (
                    <div key={d.day} onMouseEnter={() => setAt(i)} onClick={() => setAt(i)} className="flex-1 h-full flex items-end">
                        <div className={`w-full rounded-t ${at === i ? 'bg-primary-deep' : 'bg-primary'}`} style={{ height: d.value > 0 ? `${Math.max(3, (d.value / most) * 100)}%` : 0 }} />
                    </div>
                ))}
            </div>
            <div className="flex justify-between text-xs text-slate-500 mt-1.5 tabular-nums" aria-hidden="true">
                <span>{days[0]?.day}</span>
                <span>{days.at(-1)?.day}</span>
            </div>
        </figure>
    );
}
