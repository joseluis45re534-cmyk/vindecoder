'use client';

import { useState } from 'react';
import EmailLinkForm from '@/components/auth/EmailLinkForm';
import { countReports, type Plan } from '@/lib/pricing';
import { SUPPORT_EMAIL } from '@/lib/site';

// For someone who bought without an account. Their report is open either way; an emailed link
// saves it under the address they paid with. `paidWith` is that address, when this browser knows
// it. Never fill in another one: the person may be looking at a link a friend shared.
// `plan` is what they bought just now, `rest` how many reports they have left: those can only be
// used from an account. `notUsed`: no report could be made for this vehicle.
export default function SaveReportForm({ vin, paidWith, plan, rest, notUsed }: {
    vin: string;
    paidWith?: string;
    plan?: Plan;
    rest: number;
    notUsed: boolean;
}) {
    const [typed, setTyped] = useState('');
    const email = paidWith || typed;

    const reports = rest === 1 ? 'report' : countReports(rest);
    const title = notUsed
        ? rest ? `Use your ${reports} for another vehicle` : 'Your account'
        : rest ? `Use your other ${reports}` : 'Save this report';

    const cancelMail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Cancel my subscription')}&body=${encodeURIComponent(
        `Please cancel my subscription for VIN ${vin}.${email ? `\n\nI paid with ${email}.` : ''}`,
    )}`;

    return (
        <div className="w-full text-left">
            <h3 className="font-display font-bold text-slate-900">{title}</h3>
            <p className="text-sm text-slate-600 mt-1 mb-3 leading-relaxed">
                <span>{rest
                    ? `We’ll email you a link that opens your free account. Your unused reports are there${notUsed ? '' : ', and this one is saved too'}. Then look up the next VIN and open its report.`
                    : notUsed
                      ? 'We’ll email you a link that opens your free account.'
                      : 'We’ll email you a link that puts it in a free account. Then you can open it on any device.'}</span>{' '}
                {plan && !plan.monthly ? '' : 'You can manage or cancel a subscription there yourself. '}If we sent you a sign-in link within the last hour, that one works too.
            </p>
            <EmailLinkForm
                next={`/report/${vin}`}
                email={email}
                onEmail={paidWith ? undefined : setTyped}
                fieldLabel="Email you paid with"
                label="Email me the link"
            />
            <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                {(!plan || plan.monthly) && (
                    <>
                        Want to cancel a subscription by email?{' '}
                        <a href={cancelMail} className="font-semibold text-primary underline">Send us this ready-made message</a>.{' '}
                    </>
                )}
                Wrong email
                address? Write to {SUPPORT_EMAIL} with the VIN.
            </p>
        </div>
    );
}
