# Supabase Auth setup

Auth (sign-in by emailed link, sessions) runs on **Supabase**.
Purchases & reports stay in **D1**, linked to the account by **email**. Supabase
owns identity; D1 owns data.

## One-time setup

1. **Create a project** at [supabase.com](https://supabase.com) (free tier is fine).

2. **Copy the keys** — Project → Settings → API:
   - `Project URL`  → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public`  → `NEXT_PUBLIC_SUPABASE_ANON_KEY`  *(safe in the browser)*
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY`  *(secret — server only)*

   Local: put them in `.dev.vars`. Production: set each as a Pages secret:
   ```
   npx wrangler pages secret put NEXT_PUBLIC_SUPABASE_URL
   npx wrangler pages secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
   npx wrangler pages secret put SUPABASE_SERVICE_ROLE_KEY
   ```
   (Pages also needs the two `NEXT_PUBLIC_*` as build-time env vars so they inline
   into the client bundle — add them under Pages → Settings → Environment variables.)

3. **Authentication → URL configuration:**
   - **Site URL:** `https://carvinlookup.us`
   - **Redirect URLs:** add `https://carvinlookup.us/**`, `https://checkcarsvin.com/**`,
     `https://www.checkcarsvin.com/**` and `http://localhost:3000/**`. The site answers on all
     of these. For an address missing here Supabase sends the email link to the Site URL's home
     page instead. A small script there passes it on to `/auth/link`, so the person is signed
     in, but on carvinlookup.us and without the page they came from.

4. **Authentication → Sign In / Providers → Email:** keep **"Confirm email"** on. Never switch
   it off: reports and subscriptions open by email address, so a typed address must never count
   as confirmed.
   Leave the **Phone** provider off: a code sent by text message looks like an emailed link to
   the site, and would open an account without reading its mail.

5. **Emails.** Every sign-in is an email, so the project needs its own sender (Authentication →
   Emails → SMTP): Supabase's built-in one sends 2 emails an hour, and only to members of the
   project's team. With your own sender the limit starts at 30 an hour for the whole site;
   raise it under Authentication → Rate Limits before a campaign. Until a Resend key is saved in
   /admin/settings, every purchase without an account also sends one of these emails by itself, so
   it counts toward that limit. One address gets at most one email a minute, and a link is valid
   for an hour.
   Two templates are used: "Confirm sign up" the first time, "Magic link or OTP" after that.
   Supabase's own texts work. Better is the same wording in both, for example the subject
   "Your sign-in link for CarVinLookup" and a link to `{{ .ConfirmationURL }}`.
   Some mail providers open every link to check it, which uses it up. If customers report links
   that are "already used", see "Email prefetching" in Supabase's guide to email templates.

## How it flows
- **Buying needs no account.** The buyer types an email, pays at Stripe and lands on the open
  report. There `SaveReportForm.tsx` offers to email a link that puts the report and its
  subscription in an account.
- **Signing in and signing up are the same:** `sendSignInLink()` in `src/lib/sign-in.ts` mails
  a link, and the first one creates the account. Supabase checks it and opens `/auth/link`
  with the sign-in after the `#`; from there the person goes back to where they were
  (`?next=`). It works once, in any browser. Where that email was typed it signs in by itself,
  anywhere else it asks first, because a stranger can send out a link to their own account.
- **Passwords** are left to accounts confirmed before the links came (25 Dec 2026): `/login` →
  "Use my password". For newer accounts our server doesn't accept one. `src/lib/signed-in.ts`
  says why, and it is the only place that decides who is signed in.
- `/auth/callback` serves confirmation emails sent before that day. It can go in January 2027.
- **Logout** → `signOut`, which also removes what the browser remembers about purchases
  (`src/lib/visitor.ts`).
- Middleware refreshes the session and gates `/account`.
- The dashboard reads the Supabase user's **email**, then lists their D1 reports and
  resolves their Stripe customer/subscription **by that email**.

## Files
- `src/lib/supabase/{client,server,middleware}.ts` — Supabase clients.
- `src/lib/supabase/admin.ts` — service-role client (server-only). `/admin/users`
  uses it to list accounts, merged with every email collected in D1 (free-preview
  form, checkout, contact form). The D1 `users` table is legacy and no longer written.
- `src/components/auth/{AuthForm,EmailLinkForm,EmailLink}.tsx`,
  `src/components/checkout/SaveReportForm.tsx`, `src/lib/sign-in.ts`, `src/lib/signed-in.ts`,
  `/login`, `/register`, `/auth/link`, `/auth/callback`.
- `src/middleware.ts` — `/account` gate. `src/app/api/account/me` — header session.
- `src/lib/account.ts` — D1 reports/orders by email.

## Note
The old D1 password-auth (`lib/user-auth.ts`, `/api/auth/*`, the `users.password_hash`
column from migration `0002`) was removed. The `0002` migration is now optional —
its `orders` indexes are still useful, but no longer required for accounts.
