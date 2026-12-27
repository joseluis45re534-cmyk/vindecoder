'use client';

import { useState } from 'react';
import { CircleX, Loader2, Settings } from 'lucide-react';

// Opens Stripe's billing page for one subscription, named by its id or by the vehicle's VIN
// (reportId): the cancel step with `cancel`, else the overview with the card and invoices. The
// server only looks among the signed-in account's own subscriptions (see api/billing/portal).
export default function ManageSubscriptionButton({
    subscriptionId,
    reportId,
    cancel = false,
    label = 'Manage or cancel subscription',
    vehicle,
}: {
    subscriptionId?: string;
    reportId?: string;
    cancel?: boolean;
    label?: string;
    /** Read out after the label, so several of these links don't sound the same. */
    vehicle?: string;
}) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const Icon = loading ? Loader2 : cancel ? CircleX : Settings;

    const open = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/billing/portal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ subscriptionId, reportId, cancel }),
            });
            const data = (await res.json()) as { url?: string; error?: string };
            if (res.ok && data.url) window.location.href = data.url;
            else setError(data.error || 'Could not open the billing portal.');
        } catch {
            setError('Network error — please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <button
                type="button"
                onClick={open}
                disabled={loading}
                aria-label={vehicle ? `${label} for ${vehicle}` : undefined}
                className="inline-flex items-center gap-1.5 py-1.5 text-sm font-semibold text-primary hover:underline disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
            >
                <Icon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{label}</span>
            </button>
            {error && (
                <p className="text-xs text-red-600 mt-1" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}
