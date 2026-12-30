'use client';

import { useId } from 'react';
import { PACK_SIZES, SAVE_PERCENT, countReports, formatPrice, perReport, planFor, withOffer, type Plan } from '@/lib/pricing';

// How many reports, and paid once or every month. The checkout and /pricing share it.
export default function PlanPicker({ plan, onChange, monthlyOff, offer = false }: {
    plan: Plan;
    onChange: (plan: Plan) => void;
    /** Why this buyer can't take a monthly plan, for example because they have one. */
    monthlyOff?: string;
    /** This buyer has the discount of our emails, on packs paid once. */
    offer?: boolean;
}) {
    const id = useId();
    return (
        <div>
            <fieldset>
                <legend className="text-sm font-semibold text-slate-700 mb-2">How many reports?</legend>
                <div className="grid grid-cols-3 gap-2">
                    {PACK_SIZES.map((n) => {
                        const p = planFor(n, plan.monthly);
                        const chosen = n === plan.reports;
                        return (
                            <label
                                key={n}
                                className={`relative flex flex-col items-center rounded-xl border-2 px-1 py-3 text-center cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/50 has-[:focus-visible]:ring-offset-2 ${chosen ? 'border-primary bg-blue-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                            >
                                <input type="radio" name={`${id}-reports`} checked={chosen} onChange={() => onChange(p)} className="sr-only" />
                                <span className="text-xs font-semibold text-slate-600">{countReports(n)}</span>
                                <span className="text-lg font-extrabold text-slate-900 leading-tight mt-0.5">{perReport(offer ? withOffer(p) : p)}</span>
                                <span className="text-[11px] text-slate-600">{n === 1 ? 'for one' : 'each'}</span>
                            </label>
                        );
                    })}
                </div>
            </fieldset>

            <label className={`mt-3 flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 ${monthlyOff ? 'bg-slate-50' : 'cursor-pointer hover:border-slate-300'}`}>
                <input
                    type="checkbox"
                    role="switch"
                    checked={plan.monthly}
                    disabled={Boolean(monthlyOff)}
                    onChange={(e) => onChange(planFor(plan.reports, e.target.checked))}
                    aria-describedby={`${id}-note`}
                    className="peer sr-only"
                />
                <span
                    aria-hidden="true"
                    className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50 peer-focus-visible:ring-offset-2 peer-disabled:opacity-50"
                />
                <span className="text-sm leading-snug">
                    <span className="font-bold text-slate-900">Subscribe &amp; Save {SAVE_PERCENT}%</span>
                    <span id={`${id}-note`} className="block text-xs text-slate-600 mt-0.5">
                        {monthlyOff ??
                            (plan.monthly
                                ? `${countReports(plan.reports)} every month for ${formatPrice(plan.cents)}. Turn off to pay once.`
                                : `Off: you pay once and nothing renews.`)}
                    </span>
                </span>
            </label>
        </div>
    );
}
