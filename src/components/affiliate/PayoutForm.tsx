'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FIELD, MethodSelect, send } from '@/components/affiliate/ApplyForm';
import { PAYOUT_NOTE } from '@/lib/affiliate-terms';

export default function PayoutForm({ email, method, holdDays }: { email: string; method: string; holdDays: number }) {
    const router = useRouter();
    const [typed, setTyped] = useState(email);
    const [chosen, setChosen] = useState(method);
    const [state, setState] = useState<{ error?: string; saved?: boolean; busy?: boolean }>({});
    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setState({ busy: true });
        const error = await send({ action: 'payout', payout_email: typed, payout_method: chosen });
        setState(error ? { error } : { saved: true });
        if (!error) router.refresh();
    };
    return (
        <form onSubmit={submit}>
            <label htmlFor="payout-method" className="block text-sm font-semibold text-slate-700 mb-1.5">How should we pay you?</label>
            <MethodSelect id="payout-method" required value={chosen} onChange={(e) => setChosen(e.target.value)} />
            <label htmlFor="payout-email" className="block text-sm font-semibold text-slate-700 mt-4 mb-1.5">Payout email</label>
            <div className="flex flex-wrap gap-2">
                <input id="payout-email" type="email" required maxLength={200} value={typed} onChange={(e) => setTyped(e.target.value)} className={`${FIELD} flex-1 min-w-52`} />
                <button type="submit" disabled={state.busy || (typed.trim().toLowerCase() === email && chosen === method)} className="bg-primary text-white text-sm font-bold px-5 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-50 transition">
                    Save
                </button>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
                For Payoneer or Wise, the email of your account there. {PAYOUT_NOTE}{' '}
                {email ? `After a change of this email we pay nothing for ${holdDays} days, to protect you.` : 'We need both before we can pay you.'}
            </p>
            <p role="status" className={`text-sm mt-2 ${state.error ? 'text-red-600' : 'text-emerald-700'}`}>{state.error || (state.saved ? 'Saved.' : '')}</p>
        </form>
    );
}
