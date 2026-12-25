import { NextResponse } from 'next/server';
import { signedInUser } from '@/lib/signed-in';

export const runtime = 'edge';

// Lightweight "who am I" for the header nav and the sign-in pages. Backend-agnostic shape:
// { authenticated, name }. Degrades to logged-out if Supabase isn't configured.
export async function GET() {
    const user = await signedInUser();
    const body = user
        ? { authenticated: true, name: (user.user_metadata?.name as string) || null, email: user.email }
        : { authenticated: false };
    return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
