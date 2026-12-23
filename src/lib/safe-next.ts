// Where to send someone after signing in. `?next=` comes from the address bar, so a link
// made by a stranger can hold anything: a "javascript:" address would run their script on
// our site (router.push() executes it), and "https://…", "//…" or "@…" would send a freshly
// signed-in person to another site. Only a path on this site is accepted.

const HERE = 'https://site.invalid';

/** `next` as a path on this site, else `fallback`. */
export function safeNext(next: string | null | undefined, fallback: string): string {
    if (!next || !next.startsWith('/')) return fallback;
    try {
        // Parse it as a browser would: that turns "/\evil.com" and "/<tab>/evil.com" into other hosts.
        const url = new URL(next, HERE);
        // "/.//evil.com" stays on this host, but its cleaned-up path is "//evil.com".
        if (url.origin !== HERE || url.pathname.startsWith('//')) return fallback;
        return url.pathname + url.search + url.hash;
    } catch {
        return fallback;
    }
}
