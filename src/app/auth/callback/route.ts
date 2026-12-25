import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';

export const runtime = 'edge';

// Where the link in a confirmation email led until /auth/link took over (25 Dec 2026). It only
// serves emails sent before that, so it can go in January 2027. Supabase appends ?code=... to the
// address, which we exchange for a session.
export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get('code');
    const next = safeNext(searchParams.get('next'), '/account');

    if (code) {
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
            return NextResponse.redirect(`${origin}${next}`);
        }
    }
    return NextResponse.redirect(`${origin}/login?notice=link&next=${encodeURIComponent(next)}`);
}
