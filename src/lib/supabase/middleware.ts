import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { inTime, steadyFetch } from '@/lib/supabase/steady';

// Refreshes the Supabase session on each request and returns the current user.
// Degrades gracefully (user: null) when Supabase isn't configured yet, so the
// /account gate simply redirects to /login instead of crashing.
export async function updateSession(request: NextRequest): Promise<{ response: NextResponse; user: User | null }> {
    let response = NextResponse.next({ request });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return { response, user: null };

    const supabase = createServerClient(url, key, {
        global: { fetch: steadyFetch },
        cookies: {
            getAll() {
                return request.cookies.getAll();
            },
            setAll(cookiesToSet) {
                cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
                response = NextResponse.next({ request });
                cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
            },
        },
    });

    const answer = await inTime(supabase.auth.getUser());

    return { response, user: answer?.data.user ?? null };
}
