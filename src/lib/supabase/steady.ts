// Supabase's client gives up too late and too soon: it repeats a request for 25 seconds, or waits for an answer for ever, and it takes
// a busy or paused Supabase for "signed out" and deletes the sign-in. Used wherever our server asks who is signed in.

/** Every answer that isn't Supabase's own word (too many requests, an error page, a server error) becomes a 503. The client then
 *  keeps the sign-in, and signed-in.ts knows that the question wasn't answered. */
export const steadyFetch: typeof fetch = async (input, init) => {
    const res = await fetch(input, init);
    const answered = res.status < 500 && res.status !== 429 && (res.status === 204 || res.headers.get('content-type')?.includes('json'));
    return answered ? res : new Response('{}', { status: 503, headers: { 'content-type': 'application/json' } });
};

const LIMIT_MS = 6_000;
/** The result, or undefined when it takes too long. */
export function inTime<T>(work: Promise<T>): Promise<T | undefined> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<undefined>((resolve) => { timer = setTimeout(() => resolve(undefined), LIMIT_MS); });
    return Promise.race([work, late]).finally(() => clearTimeout(timer));
}
