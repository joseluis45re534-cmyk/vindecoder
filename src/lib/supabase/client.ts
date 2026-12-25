'use client';

import { createBrowserClient } from '@supabase/ssr';
import { createClient as createPlainClient } from '@supabase/supabase-js';

// Browser Supabase client (anon key). Reads the NEXT_PUBLIC_* values inlined at
// build time. Used by client components for sign-in / sign-out.
export function createClient() {
    return createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
}

/** For emailed sign-in links only. A link asked for with createClient() works just in that same
 *  browser; one of these carries the sign-in itself, so it also opens on a phone or in a mail
 *  app. This client keeps nothing: /auth/link hands the session over to createClient(). */
export function createLinkClient() {
    return createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        auth: {
            flowType: 'implicit',
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
            storageKey: 'cvl-link',
        },
    });
}
