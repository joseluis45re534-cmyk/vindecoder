// Admin screens call their /api/admin routes through adminFetch(). The admin
// sign-in is a 12-hour cookie (src/lib/auth.ts); a tab left open longer keeps
// showing the page, but every call then answers 401, so buttons looked dead or
// printed a bare "Unauthorized" (12 Dec 2026). adminFetch reports each answer
// to <AdminSessionNotice/> in the admin layout, which says to sign in again.

export const ADMIN_SESSION_EVENT = 'cvl-admin-session';

export const SIGNED_OUT_MESSAGE = 'Your admin sign-in has expired. Sign in again (see the notice at the top), then retry.';

export async function adminFetch(input: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(input, init);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ADMIN_SESSION_EVENT, { detail: { signedIn: res.status !== 401 } }));
  }
  return res;
}

/** Text for a failed admin call: an expired sign-in in plain words, else the route's own error. */
export function adminError(res: Response, body: { error?: string } | null | undefined, fallback: string): string {
  if (res.status === 401) return SIGNED_OUT_MESSAGE;
  return body?.error || fallback;
}
