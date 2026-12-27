'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { countReports, FIRST_CHOICE, formatPrice, planFor, type Plan } from '@/lib/pricing';
import { savedPlan, savePlan } from '@/lib/visitor';
import PlanPicker from '@/components/checkout/PlanPicker';

// The pack chooser on /pricing. Nothing is sold here: a sale starts from a vehicle, and the checkout
// on its page opens with the pack chosen here.
export default function PricingCard() {
    const [plan, setPlan] = useState<Plan>(FIRST_CHOICE);
    useEffect(() => setPlan((now) => savedPlan() ?? now), []);

    return (
        <div>
            <PlanPicker
                plan={plan}
                onChange={(p) => {
                    setPlan(p);
                    savePlan(p);
                }}
            />
            <div className="mt-5 flex items-end justify-between gap-3 border-t border-slate-100 pt-5">
                <div>
                    <p className="text-sm font-semibold text-slate-700">{plan.monthly ? 'Every month' : 'One payment'}</p>
                    <p className="text-xs text-slate-600">
                        {plan.monthly ? `Adds ${countReports(plan.reports)} a month until you cancel` : 'Nothing renews'}
                    </p>
                </div>
                <p className="text-right whitespace-nowrap">
                    {plan.monthly && (
                        <s className="mr-2 text-sm text-slate-500">
                            <span className="sr-only">Paid once: </span>
                            <span>{formatPrice(planFor(plan.reports, false).cents)}</span>
                        </s>
                    )}
                    <span className="font-display text-4xl font-bold text-slate-900">{formatPrice(plan.cents)}</span>
                </p>
            </div>
            <Link
                href="/#vin-search"
                className="mt-5 flex items-center justify-center gap-2 bg-accent text-white font-bold py-3.5 rounded-xl shadow-md shadow-accent/25 hover:brightness-110 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2"
            >
                <Search className="w-4 h-4" aria-hidden="true" /> Enter a VIN to start
            </Link>
            <p className="mt-3 text-center text-xs text-slate-600">You see the free vehicle preview first and pay after it.</p>
        </div>
    );
}
