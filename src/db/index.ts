
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

export interface Env {
    DB: D1Database;
    // Payments
    STRIPE_SECRET_KEY?: string;
    STRIPE_WEBHOOK_SECRET?: string;
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?: string;
    PAYPAL_CLIENT_ID?: string;
    PAYPAL_SECRET?: string;
    PAYPAL_ENV?: 'sandbox' | 'live';
    // Admin + automation
    ADMIN_PASSWORD?: string;
    ADMIN_SESSION_SECRET?: string;
    // Customer account sessions (legacy D1 auth — superseded by Supabase)
    USER_SESSION_SECRET?: string;
    // Supabase Auth (identity + email confirmation). Public values are also
    // exposed via NEXT_PUBLIC_* for the browser client.
    NEXT_PUBLIC_SUPABASE_URL?: string;
    NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
    // Server-only secret: lets /admin/users list accounts (src/lib/supabase/admin.ts).
    SUPABASE_SERVICE_ROLE_KEY?: string;
    // Our own order confirmations, sent through Resend (src/lib/mail.ts). Secret; a key saved in
    // /admin/settings wins. Without either, buyers get the emails of Stripe and Supabase only.
    RESEND_API_KEY?: string;
    RESEND_API_BASE?: string; // default https://api.resend.com
    RESEND_WEBHOOK_SECRET?: string; // whsec_…, for /api/webhooks/resend; one saved in /admin/settings wins
    ANTHROPIC_API_KEY?: string;
    ANTHROPIC_MODEL?: string;
    // Blog-draft writer (src/lib/ai-writer.ts). OPENAI_* = any OpenAI-compatible
    // Responses API — e.g. Codex models via the VNAI Pro gateway
    // (OPENAI_BASE_URL=https://api.vibi.top/v1). Used instead of Claude when
    // OPENAI_API_KEY is set, unless BLOG_AI_PROVIDER says otherwise.
    BLOG_AI_PROVIDER?: string; // "openai" | "anthropic" (optional)
    OPENAI_API_KEY?: string; // secret
    OPENAI_BASE_URL?: string; // default https://api.openai.com/v1
    OPENAI_MODEL?: string; // default gpt-6.1-sol
    OPENAI_REASONING_EFFORT?: string; // none|minimal|low|medium|high|xhigh (default medium)
    // Blog illustrations (src/lib/blog-images.ts): Workers AI draws them, R2 stores
    // them (bucket carvinlookup-blog-images), /blog-img/<file> serves them.
    AI?: { run(model: string, input: unknown, options?: unknown): Promise<unknown> };
    BLOG_IMAGES?: R2Bucket;
    BLOG_IMAGE_MODEL?: string; // default @cf/black-forest-labs/flux-2-dev
    BLOG_IMAGES_ENABLED?: string; // "false" turns images off
    CRON_SECRET?: string;
    NEXT_PUBLIC_SITE_URL?: string;
    // The Google tag (Analytics / Ads) is set in admin → Settings → Google tag, not here.
    // DataForSEO Labs API — SEO keyword discovery (Basic auth: login:password).
    // Server-side secret. Powers the automated keyword-research → blog pipeline.
    DATAFORSEO_LOGIN?: string;
    DATAFORSEO_PASSWORD?: string;
    DATAFORSEO_BASE?: string; // default https://api.dataforseo.com
    // Vehicle data provider
    AUTODEV_API_KEY?: string;
    // GoodCar B2B API (legacy VIN provider — superseded by VinCheck)
    GOODCAR_API_BASE?: string;
    GOODCAR_API_KEY?: string;
    GOODCAR_AUTH_HEADER?: string; // default "Authorization"
    GOODCAR_AUTH_PREFIX?: string; // default "Bearer"
    GOODCAR_TIMEOUT_MS?: string;
    // VinCheck Partner API v1 (active VIN preview + paid report provider).
    // Server-side secret — never exposed to the browser. Use the vc_test_ key in
    // dev/preview, the vc_live_ key in production.
    VINCHECK_API_KEY?: string;
    VINCHECK_API_BASE?: string; // default https://vincheck.it.com/api/v1
    VINCHECK_TIMEOUT_MS?: string;
    // ClearVin Vendor API (src/lib/clearvin.ts), switched on in /admin/settings.
    // Server-side secrets. The account is for the live site; the one-month test token
    // answers only for ClearVin's test VINs and is ignored unless the site runs on localhost.
    CLEARVIN_EMAIL?: string;
    CLEARVIN_PASSWORD?: string;
    CLEARVIN_TEST_TOKEN?: string;
    CLEARVIN_API_BASE?: string; // default https://www.clearvin.com/rest/vendor
    PREVIEW_RATE_LIMIT_PER_HOUR?: string;
    REPORT_CACHE_TTL_DAYS?: string;
}

export const getDb = (env: Env) => {
    return drizzle(env.DB, { schema });
};

export type DB = ReturnType<typeof getDb>;
