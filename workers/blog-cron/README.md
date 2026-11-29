# Blog automation heartbeat (Cloudflare Worker)

Cloudflare Pages has no scheduled jobs, so this small Worker calls the site's
own blog automation on a timer:

| When | Calls | What happens |
|---|---|---|
| Every hour (minute 7) | `POST /api/cron/blog` | Runs the blog batch **only when it is due** under the schedule set in `/admin/blog` (enabled, time of day, posts per run, quality threshold). Otherwise it just answers "not due". |
| Mondays 06:15 UTC | `POST /api/cron/keywords` | DataForSEO keyword discovery; new keywords wait for your approval in `/admin/blog`. |

## One-time setup

The site's Pages project must already have `CRON_SECRET`, `ANTHROPIC_API_KEY`,
`DATAFORSEO_LOGIN` and `DATAFORSEO_PASSWORD` set.

From the repository root:

```bash
npx wrangler deploy -c workers/blog-cron/wrangler.toml
npx wrangler secret put CRON_SECRET -c workers/blog-cron/wrangler.toml   # paste the SAME value as on the Pages project
```

Then check it in the Cloudflare dashboard: Workers & Pages → `carvinlookup-blog-cron`
→ Settings → Triggers shows both cron schedules, and Logs shows each call's
result. Changing posting times or quantities needs no redeploy — do it in `/admin/blog`.
