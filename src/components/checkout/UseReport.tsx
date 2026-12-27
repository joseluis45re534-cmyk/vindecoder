'use client';

import { useState } from 'react';
import { Loader2, LockOpen } from 'lucide-react';
import { countReports } from '@/lib/pricing';
import { CheckoutAgreement } from '@/components/checkout/PackCheckout';

// Instead of the checkout, for an account that still has reports.
export default function UseReport({ vin, left }: { vin: string; left: number }) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const open = async () => {
        if (loading) return;
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/report/unlock', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ vin }),
            });
            const data = (await res.json()) as { error?: string };
            // The server then shows the report. After "no reports left" it shows the checkout.
            if (res.ok || res.status === 402) return window.location.reload();
            setError(data.error || 'Something went wrong. Please try again.');
        } catch {
            setError('Network error. Please try again.');
        }
        setLoading(false);
    };

    const button = 'Open the full report';
    return (
        <div>
            <p className="font-display text-xl font-bold text-slate-900">You have {countReports(left)} left</p>
            <p className="text-sm text-slate-600 mt-1.5 mb-5 leading-relaxed">
                Opening this vehicle uses 1 of them. There is nothing to pay, and you can open the report again as often as you like.
            </p>
            <button
                type="button"
                onClick={open}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 font-bold py-3.5 rounded-xl bg-accent text-white shadow-md shadow-accent/25 transition-[filter,opacity,transform] hover:brightness-110 active:scale-[0.98] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2"
            >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <LockOpen className="w-4 h-4" aria-hidden="true" />}
                <span>{button}</span>
            </button>
            {error && <p className="text-xs text-red-600 text-center mt-2" role="alert">{error}</p>}
            <CheckoutAgreement button={button} paying={false} />
        </div>
    );
}
