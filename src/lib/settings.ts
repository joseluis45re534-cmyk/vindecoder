// Runtime settings stored in the D1 `settings` table, editable from the admin
// panel. Each helper merges DB-stored values over environment defaults so the
// admin UI can override payment credentials without a redeploy.
//
// SECURITY: payment secrets stored in D1 are write-only to the UI — the API
// never returns raw secret values, only a masked hint + "set" boolean. For
// production, Cloudflare Pages secrets (env) remain the recommended source;
// DB values are an override for operators who prefer UI configuration.

import { getDb, type Env } from '@/db';
import { settings } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { DEFAULT_SCHEDULE, type BlogSchedule } from '@/lib/blog-schedule';
import { clearvinAccess } from '@/lib/clearvin';
import { GOOGLE_TAG_SETTING, type GoogleTagSetting } from '@/lib/google-tag';

export async function readSetting<T>(env: Partial<Env>, key: string): Promise<T | null> {
  try {
    if (!env.DB) return null;
    const db = getDb(env as { DB: D1Database });
    const rows = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
    if (rows.length === 0) return null;
    return rows[0].value as T;
  } catch {
    return null;
  }
}

/** The same, but throws when the database doesn't answer: for places where "nothing stored" would be
 *  the wrong answer. */
export async function readSettingOrThrow<T>(env: Partial<Env>, key: string): Promise<T | null> {
  if (!env.DB) return null;
  const [row] = await getDb(env as { DB: D1Database }).select().from(settings).where(eq(settings.key, key)).limit(1);
  return (row?.value ?? null) as T | null;
}

export async function writeSetting(env: Partial<Env>, key: string, value: unknown): Promise<boolean> {
  try {
    if (!env.DB) return false;
    const db = getDb(env as { DB: D1Database });
    await db
      .insert(settings)
      .values({ key, value: value as object, updated_at: new Date().toISOString() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: value as object, updated_at: new Date().toISOString() },
      });
    return true;
  } catch (err) {
    // Never the error itself: drizzle's message holds the values, and some settings are keys.
    console.error('writeSetting failed:', key, err instanceof Error && err.cause instanceof Error ? err.cause.message : 'database error');
    return false;
  }
}

export async function deleteSetting(env: Partial<Env>, key: string): Promise<void> {
  if (!env.DB) return;
  await getDb(env as { DB: D1Database }).delete(settings).where(eq(settings.key, key));
}

// ---------- Blog automation schedule ----------

export async function getBlogSchedule(env: Partial<Env>, read = readSetting): Promise<BlogSchedule> {
  const stored = await read<Partial<BlogSchedule>>(env, 'blog_schedule');
  return { ...DEFAULT_SCHEDULE, ...(stored || {}) };
}

/** Throws when the stored schedule can't be read or saved: a patch on top of the defaults would switch
 *  the automation off and reset its times. */
export async function setBlogSchedule(env: Partial<Env>, patch: Partial<BlogSchedule>): Promise<BlogSchedule> {
  const stored = await readSettingOrThrow<Partial<BlogSchedule>>(env, 'blog_schedule');
  const next: BlogSchedule = { ...DEFAULT_SCHEDULE, ...stored, ...patch };
  if (!(await writeSetting(env, 'blog_schedule', next))) throw new Error('The blog schedule could not be saved.');
  return next;
}

// ---------- Blog automation: competitor domains ----------
// Domains whose Google rankings feed keyword discovery (see keyword-discovery.ts).

export async function getCompetitorDomains(env: Partial<Env>, read = readSetting): Promise<string[]> {
  const stored = await read<{ domains?: unknown }>(env, 'blog_competitors');
  const list = Array.isArray(stored?.domains) ? stored.domains : [];
  return list.filter((d): d is string => typeof d === 'string' && d.length > 0);
}

export async function setCompetitorDomains(env: Partial<Env>, domains: string[]): Promise<boolean> {
  return writeSetting(env, 'blog_competitors', { domains });
}

// ---------- Vehicle-data provider ----------

export type ReportProvider = 'vincheck' | 'clearvin';

/** Who supplies previews and new reports. ClearVin only when an admin has switched it
 *  on (/admin/settings) and its credentials are there, so a missing secret can never
 *  take the checkout down. */
export async function getReportProvider(env: Partial<Env>, read = readSetting): Promise<ReportProvider> {
  const stored = await read<{ provider?: string }>(env, 'report_provider');
  return stored?.provider === 'clearvin' && clearvinAccess(env) ? 'clearvin' : 'vincheck';
}

export async function setReportProvider(env: Partial<Env>, provider: ReportProvider): Promise<boolean> {
  return writeSetting(env, 'report_provider', { provider });
}

// ---------- Design of a ClearVin report ----------

export type ReportDesign = 'original' | 'own';

/** How a bought ClearVin report is shown: ClearVin's own page and PDF, or ours made from the same
 *  data (src/lib/own-report.ts). The original until an admin switches, because ClearVin's
 *  conditions (Dec 2026) say the report must stay unmodified: ours needs their written OK. */
export async function getReportDesign(env: Partial<Env>, read = readSetting): Promise<ReportDesign> {
  const stored = await read<{ design?: string }>(env, 'report_design');
  return stored?.design === 'own' ? 'own' : 'original';
}

export async function setReportDesign(env: Partial<Env>, design: ReportDesign): Promise<boolean> {
  return writeSetting(env, 'report_design', { design });
}

/** The last time a customer got ClearVin's original although our own design is switched on. */
export interface OriginalShown { at: string; reportId: string; why: string }

export const getOriginalShown = (env: Partial<Env>): Promise<OriginalShown | null> => readSetting<OriginalShown>(env, 'report_original_shown');

export const noteOriginalShown = (env: Partial<Env>, reportId: string, why: string): Promise<boolean> =>
  writeSetting(env, 'report_original_shown', { at: new Date().toISOString(), reportId, why: why.slice(0, 300) });

// ---------- Payment credentials ----------

export interface PaymentConfig {
  stripeSecret?: string;
  stripeWebhookSecret?: string;
  stripePublishable?: string;
  paypalClientId?: string;
  paypalSecret?: string;
  paypalEnv?: 'sandbox' | 'live';
}

interface StoredPayments {
  stripeSecret?: string;
  stripeWebhookSecret?: string;
  stripePublishable?: string;
  paypalClientId?: string;
  paypalSecret?: string;
  paypalEnv?: 'sandbox' | 'live';
}

// Resolve effective payment config: DB override wins, else env.
export async function getPaymentConfig(env: Partial<Env>): Promise<PaymentConfig> {
  const stored = (await readSetting<StoredPayments>(env, 'payments')) || {};
  return {
    stripeSecret: stored.stripeSecret || env.STRIPE_SECRET_KEY,
    stripeWebhookSecret: stored.stripeWebhookSecret || env.STRIPE_WEBHOOK_SECRET,
    stripePublishable: stored.stripePublishable || env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    paypalClientId: stored.paypalClientId || env.PAYPAL_CLIENT_ID,
    paypalSecret: stored.paypalSecret || env.PAYPAL_SECRET,
    paypalEnv: stored.paypalEnv || (env.PAYPAL_ENV as 'sandbox' | 'live') || 'sandbox',
  };
}

function mask(v?: string): string | null {
  if (!v) return null;
  if (v.length <= 8) return '••••';
  return `${v.slice(0, 4)}••••${v.slice(-4)}`;
}

// Safe-for-UI status: never leaks the full secret, only a masked hint.
export async function getPaymentStatus(env: Partial<Env>) {
  const stored = (await readSettingOrThrow<StoredPayments>(env, 'payments')) || {}; // a failed read must not say "not set"
  const cfg = await getPaymentConfig(env);
  const source = (key: keyof StoredPayments, envVal?: string) =>
    stored[key] ? 'db' : envVal ? 'env' : 'unset';
  return {
    stripeSecret: { set: !!cfg.stripeSecret, hint: mask(cfg.stripeSecret), source: source('stripeSecret', env.STRIPE_SECRET_KEY) },
    stripeWebhookSecret: { set: !!cfg.stripeWebhookSecret, hint: mask(cfg.stripeWebhookSecret), source: source('stripeWebhookSecret', env.STRIPE_WEBHOOK_SECRET) },
    stripePublishable: { set: !!cfg.stripePublishable, hint: mask(cfg.stripePublishable), source: source('stripePublishable', env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) },
    paypalClientId: { set: !!cfg.paypalClientId, hint: mask(cfg.paypalClientId), source: source('paypalClientId', env.PAYPAL_CLIENT_ID) },
    paypalSecret: { set: !!cfg.paypalSecret, hint: mask(cfg.paypalSecret), source: source('paypalSecret', env.PAYPAL_SECRET) },
    paypalEnv: { value: cfg.paypalEnv },
    persistable: !!env.DB,
  };
}

// Merge new (non-empty) values into stored payments. Empty string = leave as-is.
export async function setPaymentConfig(
  env: Partial<Env>,
  incoming: Partial<StoredPayments>
): Promise<boolean> {
  let stored: StoredPayments | null;
  try {
    stored = await readSettingOrThrow<StoredPayments>(env, 'payments');
  } catch {
    return false; // saving now would drop the other keys
  }
  const next: StoredPayments = { ...stored };
  for (const [k, v] of Object.entries(incoming)) {
    if (v !== undefined && v !== '') (next as Record<string, unknown>)[k] = v;
  }
  return writeSetting(env, 'payments', next);
}

// ---------- Google tag (admin → Settings → Google tag) ----------

export async function getGoogleTag(env: Partial<Env>): Promise<GoogleTagSetting | null> {
  const stored = await readSetting<GoogleTagSetting>(env, GOOGLE_TAG_SETTING);
  return stored && Array.isArray(stored.ids) && stored.ids.length > 0 ? stored : null;
}

/** Saves the tag, or removes it with null. False when the database refused. */
export async function setGoogleTag(env: Partial<Env>, tag: GoogleTagSetting | null): Promise<boolean> {
  if (tag) return writeSetting(env, GOOGLE_TAG_SETTING, tag);
  if (!env.DB) return false;
  try {
    await deleteSetting(env, GOOGLE_TAG_SETTING);
    return true;
  } catch (err) {
    console.error('Removing the Google tag failed:', err);
    return false;
  }
}
