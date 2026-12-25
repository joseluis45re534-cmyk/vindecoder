'use client';

import { useState } from 'react';
import EmailLinkForm from '@/components/auth/EmailLinkForm';
import { SUPPORT_EMAIL } from '@/lib/site';

// For someone who bought without an account. Their report is open either way; an emailed link
// saves it under the address they paid with. `paidWith` is that address, when this browser knows
// it. Never fill in another one: the person may be looking at a link a friend shared.
export default function SaveReportForm({ vin, paidWith }: { vin: string; paidWith?: string }) {
    const [typed, setTyped] = useState('');
    const email = paidWith || typed;

    const cancelMail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Cancel my subscription')}&body=${encodeURIComponent(
        `Please cancel my subscription for VIN ${vin}.${email ? `\n\nI paid with ${email}.` : ''}`,
    )}`;

    return (
        <div className="w-full text-left">
            <h3 className="font-display font-bold text-slate-900">Save this report</h3>
            <p className="text-sm text-slate-600 mt-1 mb-3 leading-relaxed">
                We&apos;ll email you a link that puts it in a free account. Then you can open it on any device, and manage or
                cancel your trial yourself.
            </p>
            <EmailLinkForm
                next={`/report/${vin}`}
                email={email}
                onEmail={paidWith ? undefined : setTyped}
                fieldLabel="Email you paid with"
                label="Email me the link"
            />
            <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                Prefer to cancel by email?{' '}
                <a href={cancelMail} className="font-semibold text-primary underline">Send us this ready-made message</a>. Wrong email
                address? Write to {SUPPORT_EMAIL} with the VIN.
            </p>
        </div>
    );
}
