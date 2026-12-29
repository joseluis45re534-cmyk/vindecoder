'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

/** A text with a button that copies it. */
export default function CopyText({ text, what, mono = false }: { text: string; what: string; mono?: boolean }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* not allowed here: the text can still be selected */
        }
    };
    return (
        <div className="flex items-start gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <p className={`flex-1 min-w-0 text-sm text-slate-800 break-words ${mono ? 'font-mono text-xs leading-5' : ''}`}>{text}</p>
            <button type="button" onClick={copy} aria-label={`Copy ${what}`} className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-primary px-2 py-1 rounded-lg hover:bg-white">
                {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
            </button>
        </div>
    );
}
