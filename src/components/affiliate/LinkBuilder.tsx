'use client';

import { useState } from 'react';
import CopyText from '@/components/affiliate/CopyText';
import { FIELD } from '@/components/affiliate/ApplyForm';

const PAGES = [
    { path: '/', label: 'Home page (VIN search)' },
    { path: '/pricing', label: 'Pricing' },
    { path: '/salvage-check', label: 'Salvage title check' },
    { path: '/odometer-check', label: 'Odometer check' },
    { path: '/stolen-vehicle-check', label: 'Stolen vehicle check' },
    { path: '/vin-decoder', label: 'VIN decoder' },
];

/** An affiliate's own link to any page of ours, with a name for the campaign if they like. */
export default function LinkBuilder({ site, code }: { site: string; code: string }) {
    const [page, setPage] = useState('/');
    const [typed, setTyped] = useState('');
    const sub = typed.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '').slice(0, 40);
    // A path, or an address of ours with or without https://. A cookie from another address wouldn't count here.
    const host = new URL(site).host;
    const typedPage = page.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    const rest = typedPage.toLowerCase().startsWith(host) ? typedPage.slice(host.length) : typedPage;
    const path = !rest ? '/' : rest.startsWith('/') ? rest.split(/[?#]/)[0] : null;
    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="page" className="block text-sm font-semibold text-slate-700 mb-1.5">Page of ours</label>
                    <input id="page" list="pages" value={page} onChange={(e) => setPage(e.target.value)} className={FIELD} />
                    <datalist id="pages">{PAGES.map((p) => <option key={p.path} value={p.path}>{p.label}</option>)}</datalist>
                    <p className="text-xs text-slate-500 mt-1.5">Choose one, or paste the address of any page of ours.</p>
                </div>
                <div>
                    <label htmlFor="campaign" className="block text-sm font-semibold text-slate-700 mb-1.5">Campaign (optional)</label>
                    <input id="campaign" value={typed} maxLength={40} placeholder="youtube-june" onChange={(e) => setTyped(e.target.value)} className={FIELD} />
                    <p className="text-xs text-slate-500 mt-1.5">Shows you which of your links bring sales.</p>
                </div>
            </div>
            {path === null ? <p role="alert" className="text-sm text-red-600">This is not a page of {host}. Start with a slash, for example /pricing.</p> : <CopyText what="your link" mono text={`${site}${path}?ref=${code}${sub ? `&sub=${sub}` : ''}`} />}
        </div>
    );
}
