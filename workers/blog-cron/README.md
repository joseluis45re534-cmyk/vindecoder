# Blog automation heartbeat (Cloudflare Worker)

Cloudflare Pages has no scheduled jobs, so this small Worker calls the site's
own blog automation on a timer:

| When | Calls | What happens |
|---|---|---|
| Every hour (minute 7) | `POST /api/cron/blog` | First sends the emails of new orders that didn't go out (20 seconds at most). Then it starts a batch of drafts **only when one is due** under the schedule set in `/admin/blog`, writes the next article of that batch (one per call, 2 to 5 minutes), then draws pictures for upcoming posts inside the daily picture budget. With nothing to do it answers right away. |
| Every hour (minute 37) | `POST /api/cron/followups` | Sends the emails after a free preview that are due, 6 people at most. Does nothing while they are switched off in `/admin/followups`. |
| Mondays 06:15 UTC | `POST /api/cron/keywords` | DataForSEO keyword discovery; new keywords wait for your approval in `/admin/blog`. |

Publishing needs no call at all: a scheduled post carries its publishing time and
the public pages show it from that moment on.

## One-time setup

The site's Pages project must already have `CRON_SECRET`, `OPENAI_API_KEY` (or
`ANTHROPIC_API_KEY`), `DATAFORSEO_LOGIN` and `DATAFORSEO_PASSWORD` set.

From the repository root:

```bash
npx wrangler deploy -c workers/blog-cron/wrangler.toml
npx wrangler secret put CRON_SECRET -c workers/blog-cron/wrangler.toml   # paste the SAME value as on the Pages project
```

Then check it in the Cloudflare dashboard: Workers & Pages → `carvinlookup-blog-cron`
→ Settings → Triggers shows all three cron schedules, and Logs shows each call's
result (the draft written, pictures drawn, or the error). The site answers HTTP 200
even when a draft failed: read `error` in the logged text. Changing posting times
or quantities needs no redeploy — do it in `/admin/blog`.
