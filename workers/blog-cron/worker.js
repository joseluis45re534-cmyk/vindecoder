// Blog automation heartbeat — a tiny Cloudflare Worker with Cron Triggers.
//
// Cloudflare Pages (where the site runs) has no cron, so this Worker calls the
// site's own automation endpoints on a timer:
//   - every hour  -> POST /api/cron/blog      (the endpoint self-gates on the
//                    schedule set in /admin/blog, so posts only go out at the
//                    configured time and quantity)
//   - Mondays     -> POST /api/cron/keywords  (DataForSEO keyword discovery;
//                    new terms wait for approval in /admin/blog)
//
// Deploy once (see README.md in this folder). It needs one secret, CRON_SECRET,
// equal to the CRON_SECRET set on the Pages project.

const KEYWORDS_CRON = '15 6 * * 1';

export default {
  async scheduled(event, env, ctx) {
    const path = event.cron === KEYWORDS_CRON ? '/api/cron/keywords' : '/api/cron/blog';
    ctx.waitUntil(call(env, path));
  },
};

async function call(env, path) {
  const site = (env.SITE_URL || 'https://carvinlookup.us').replace(/\/$/, '');
  if (!env.CRON_SECRET) {
    console.error('CRON_SECRET is not set on the blog-cron Worker');
    return { ok: false, error: 'CRON_SECRET missing' };
  }
  try {
    const res = await fetch(`${site}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    const text = await res.text();
    // Logged to the Worker's logs (Workers & Pages -> blog-cron -> Logs).
    console.log(`${path} -> HTTP ${res.status}: ${text.slice(0, 500)}`);
    return { ok: res.ok, status: res.status, body: text.slice(0, 2000) };
  } catch (err) {
    console.error(`${path} failed:`, err);
    return { ok: false, error: String(err) };
  }
}
