
import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, real, index, uniqueIndex, primaryKey } from 'drizzle-orm/sqlite-core';

/** Generated vehicle history reports. */
export const reports = sqliteTable('reports', {
    id: text('id').primaryKey(),
    vin: text('vin').notNull(),
    make: text('make'),
    model: text('model'),
    year: integer('year'),
    data: text('data', { mode: 'json' }).notNull(), // Stores full raw report
    is_unlocked: integer('is_unlocked', { mode: 'boolean' }).default(false),
    order_id: text('order_id'),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    vinIdx: index('reports_vin_idx').on(t.vin),
}));

/** LEGACY — accounts from the retired custom D1 auth. Nothing writes here any
 *  more: accounts live in Supabase Auth (SUPABASE_SETUP.md), and /admin/users
 *  lists them from there. Don't read or count accounts from this table. */
export const users = sqliteTable('users', {
    id: text('id').primaryKey(),
    email: text('email').notNull().unique(),
    name: text('name'),
    role: text('role', { enum: ['customer', 'admin'] }).default('customer'),
    // PBKDF2-HMAC-SHA256 verifier, stored as `salt$hash` (Web Crypto, edge-safe).
    // Null for accounts created without a password (e.g. future OAuth/magic-link).
    password_hash: text('password_hash'),
    email_verified: integer('email_verified', { mode: 'boolean' }).default(false),
    stripe_customer_id: text('stripe_customer_id'),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
    updated_at: text('updated_at').default(sql`CURRENT_TIMESTAMP`),
});

/** Payment orders (Stripe or PayPal). */
export const orders = sqliteTable('orders', {
    id: text('id').primaryKey(),
    user_id: text('user_id'),
    email: text('email'),
    report_id: text('report_id'),
    plan_id: text('plan_id').notNull(),
    provider: text('provider', { enum: ['stripe', 'paypal'] }).notNull(),
    provider_ref: text('provider_ref'), // session id / capture id
    amount_cents: integer('amount_cents').notNull(),
    currency: text('currency').default('usd'),
    status: text('status', { enum: ['pending', 'paid', 'failed', 'refunded'] }).default('pending'),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
    // The pack this vehicle's report was taken from. Null when it used up none: sales before the
    // packs, monthly renewals (they name no vehicle), and reports that couldn't be made.
    pack_id: text('pack_id'),
}, (t) => ({
    emailIdx: index('orders_email_idx').on(t.email),
    userIdx: index('orders_user_id_idx').on(t.user_id),
    refIdx: index('orders_provider_ref_idx').on(t.provider_ref),
    packIdx: index('orders_pack_id_idx').on(t.pack_id),
}));

/** The reports a buyer paid for: one row per payment, the first one and each monthly renewal. What
 *  is left of a pack is never stored: it is reports - refunded - the paid orders with this pack_id.
 *  See src/lib/packs.ts. */
export const reportPacks = sqliteTable('report_packs', {
    id: text('id').primaryKey(), // Stripe Checkout session, or the invoice of a renewal
    email: text('email').notNull(),
    plan_id: text('plan_id').notNull(),
    reports: integer('reports').notNull(),
    amount_cents: integer('amount_cents').notNull(),
    refunded: integer('refunded').notNull().default(0), // reports taken back by a refund
    created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    reportPacksEmailIdx: index('report_packs_email_idx').on(t.email),
}));

/** People who send us buyers and earn a commission. See src/lib/affiliates.ts. */
export const affiliates = sqliteTable('affiliates', {
    id: text('id').primaryKey(),
    email: text('email').notNull().unique(), // the account they sign in with
    code: text('code').notNull().unique(), //   ?ref=<code>, lower case
    name: text('name'),
    // Only an approved one gets clicks counted and commissions, for renewals too.
    status: text('status', { enum: ['applied', 'approved', 'paused', 'declined'] }).notNull().default('applied'),
    // Rates of their own; null means the usual ones (src/lib/affiliate-terms.ts).
    once_percent: integer('once_percent'),
    monthly_percent: integer('monthly_percent'),
    // What they told us when they applied, and the terms they agreed to (their date) then.
    website: text('website'),
    promotes: text('promotes'),
    country: text('country'),
    terms_version: text('terms_version'),
    // Where their money goes. After a change nothing is due for some days, in case it wasn't them.
    // Where Wise or Mercury asks them for their bank details, which we never store. The columns are
    // still called paypal, from the first day.
    payout_email: text('paypal'),
    payout_changed_at: text('paypal_changed_at'),
    payout_method: text('payout_method'), // a key of PAYOUT_METHODS (affiliate-terms.ts)
    // Ours: we have their tax form (never the form or its numbers), when somebody last looked at what
    // they publish about us, and notes. Only the admin panel shows these three.
    tax_form_at: text('tax_form_at'),
    checked_at: text('checked_at'),
    note: text('note'),
    created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

/** What we paid an affiliate: written down by an admin after sending the money. */
export const affiliatePayouts = sqliteTable('affiliate_payouts', {
    reference: text('reference').primaryKey(), // the transfer's number, so no payment is written down twice
    affiliate_id: text('affiliate_id').notNull(),
    cents: integer('cents').notNull(),
    paid_to: text('paid_to').notNull(),
    created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    affiliatePayoutsIdx: index('affiliate_payouts_affiliate_idx').on(t.affiliate_id),
}));

/** A change of an affiliate's balance by hand, with the reason they see: a sale we missed, or one that
 *  broke the terms. */
export const affiliateCorrections = sqliteTable('affiliate_corrections', {
    id: text('id').primaryKey(),
    affiliate_id: text('affiliate_id').notNull(),
    cents: integer('cents').notNull(), // below zero takes away
    reason: text('reason').notNull(),
    created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    affiliateCorrectionsIdx: index('affiliate_corrections_affiliate_idx').on(t.affiliate_id),
}));

/** Clicks and checkouts of an affiliate, added up per day and campaign: nothing about visitors. */
export const affiliateDays = sqliteTable('affiliate_days', {
    affiliate_id: text('affiliate_id').notNull(),
    day: text('day').notNull(), // YYYY-MM-DD, UTC
    sub: text('sub').notNull().default(''), // the campaign in the link, '' for none
    clicks: integer('clicks').notNull().default(0),
    checkouts: integer('checkouts').notNull().default(0),
}, (t) => ({
    pk: primaryKey({ columns: [t.affiliate_id, t.day, t.sub] }),
}));

/** What an affiliate earned: one row per payment of a buyer they sent. They are owed cents -
 *  back_cents. commissionFor() fills the columns in this order: add new ones there too. */
export const affiliateCommissions = sqliteTable('affiliate_commissions', {
    // Like report_packs.id. A Checkout session id opens the buyer's report: never show it to an affiliate.
    id: text('id').primaryKey(),
    affiliate_id: text('affiliate_id').notNull(),
    plan_id: text('plan_id').notNull(),
    amount_cents: integer('amount_cents').notNull(), // what the buyer paid
    percent: integer('percent').notNull(),
    cents: integer('cents').notNull(),
    back_cents: integer('back_cents').notNull().default(0), // taken back by a refund or a dispute
    sub: text('sub').notNull().default(''),
    subscription: text('subscription'), // Stripe's, for a monthly plan
    payable_at: text('payable_at').notNull(),
    created_at: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    affiliateIdx: index('affiliate_commissions_affiliate_idx').on(t.affiliate_id),
    subscriptionIdx: index('affiliate_commissions_subscription_idx').on(t.subscription),
}));

/** ClearVin reports bought for customers: one row per purchase, so each purchase is
 *  ordered (and billed to us) once. Holds ClearVin's Report ID only; the report is
 *  fetched by that ID, free and unmodified, every time the customer opens it.
 *  See src/lib/clearvin-orders.ts. */
export const clearvinReports = sqliteTable('clearvin_reports', {
    order_ref: text('order_ref').primaryKey(), // orders.provider_ref (Stripe session id)
    vin: text('vin').notNull(),
    email: text('email'),
    report_id: text('report_id'), //             null until ClearVin has made the report
    claimed_at: integer('claimed_at').notNull().default(0), // ms; a request is ordering it now
    unclear_attempts: integer('unclear_attempts').notNull().default(0), // may have been billed without an ID
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    clearvinReportsVinIdx: index('clearvin_reports_vin_idx').on(t.vin),
}));

/** Who gets our emails about a car they looked up, one row per address. The rules are in
 *  src/lib/followups.ts. Times are in ms. */
export const followups = sqliteTable('followups', {
    id: text('id').primaryKey(),
    email: text('email').notNull().unique(), // trimmed, lower case
    vin: text('vin').notNull(), // the one car this round is about
    car: text('car', { mode: 'json' }).notNull(), // what its free preview showed (FollowupCar)
    // A round is at most four emails about one car.
    round_at: integer('round_at').notNull(),
    state: text('state', { enum: ['waiting', 'ended'] }).notNull().default('waiting'),
    ended_why: text('ended_why', { enum: ['done', 'bought', 'unsubscribed', 'bounced', 'complained', 'stopped', 'refused', 'late'] }),
    step: text('step', { enum: ['findings', 'risks', 'last'] }).notNull().default('findings'), // the next one
    checkout: text('checkout', { enum: ['due', 'sent'] }), // the email about an unfinished checkout, which goes first
    plan_id: text('plan_id'), // what they chose there
    next_at: integer('next_at'), // null: nothing more to send
    lease_until: integer('lease_until').notNull().default(0), // a run is sending to them until then
    offer_until: integer('offer_until'), // the discount we promised them
    bought_order: text('bought_order'), // orders.id of the purchase that ended the round
    blocked_at: integer('blocked_at'), // unsubscribed, bounced or complained: never write again
    // What they agreed to, and where.
    consent_at: integer('consent_at').notNull(),
    consent_version: text('consent_version').notNull(),
    consent_mode: text('consent_mode', { enum: ['notice', 'box'] }).notNull(),
    country: text('country').notNull(),
    site: text('site').notNull(), // which of our addresses they were on: the emails lead back there
}, (t) => ({
    followupsNextIdx: index('followups_next_idx').on(t.next_at),
}));

/** Every follow-up email. Its id is in the links of that email. */
export const followupMails = sqliteTable('followup_mails', {
    id: text('id').primaryKey(),
    followup_id: text('followup_id').notNull(),
    round_at: integer('round_at').notNull(),
    kind: text('kind', { enum: ['findings', 'checkout', 'risks', 'last'] }).notNull(),
    vin: text('vin').notNull(),
    asked_at: integer('asked_at').notNull(), // when we first asked the mail service with the present key
    refused: integer('refused').notNull().default(0), // how often it said no; each time the key changes
    sent_at: integer('sent_at'),
    clicked_at: integer('clicked_at'),
}, (t) => ({
    // Each kind goes out once per round, whatever happens.
    followupMailsOnce: uniqueIndex('followup_mails_once').on(t.followup_id, t.round_at, t.kind),
    followupMailsSentIdx: index('followup_mails_sent_idx').on(t.sent_at),
}));

/** Blog posts (keyword-driven content pipeline). */
export const posts = sqliteTable('posts', {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description'),
    keyword: text('keyword'), // primary target keyword
    body: text('body').notNull(), // markdown
    cover_image: text('cover_image'),
    author: text('author').default('CarVinLookup Editorial'),
    status: text('status', { enum: ['draft', 'in_review', 'scheduled', 'published'] }).default('draft'),
    // Provenance + editorial gate — we disclose AI assistance and require human review.
    ai_assisted: integer('ai_assisted', { mode: 'boolean' }).default(true),
    reviewed_by: text('reviewed_by'),
    quality_score: real('quality_score'), // 0-100 from quality gate
    scheduled_for: text('scheduled_for'),
    published_at: text('published_at'),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
    updated_at: text('updated_at').default(sql`CURRENT_TIMESTAMP`),
});

/** Keyword backlog that feeds the content pipeline. `candidate` = discovered by
 *  DataForSEO, awaiting admin review; `queued` = approved, eligible for drafting. */
export const keywords = sqliteTable('keywords', {
    id: text('id').primaryKey(),
    term: text('term').notNull().unique(),
    intent: text('intent', { enum: ['informational', 'commercial', 'transactional', 'navigational'] }).default('informational'),
    priority: integer('priority').default(0), // opportunity score (volume vs difficulty)
    status: text('status', { enum: ['candidate', 'queued', 'drafting', 'done', 'skipped'] }).default('queued'),
    // DataForSEO metrics (null for manually-added terms).
    search_volume: integer('search_volume'),
    difficulty: integer('difficulty'), // 0-100 keyword difficulty
    cpc: real('cpc'),
    source: text('source'), // e.g. 'manual', 'dataforseo:ideas', 'dataforseo:suggestions'
    cluster: text('cluster'), // seed category (brands, checks, how-to, problems)
    post_id: text('post_id'),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

/** First-party analytics events. */
export const events = sqliteTable('events', {
    id: text('id').primaryKey(),
    name: text('name').notNull(), // pageview, vin_search, checkout_started, purchase
    path: text('path'),
    referrer: text('referrer'),
    country: text('country'),
    meta: text('meta', { mode: 'json' }),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

/** Mutable site settings (pricing overrides, toggles) editable from admin. */
export const settings = sqliteTable('settings', {
    key: text('key').primaryKey(),
    value: text('value', { mode: 'json' }).notNull(),
    updated_at: text('updated_at').default(sql`CURRENT_TIMESTAMP`),
});

/** Visitor support chat sessions — bot-first, with handoff to a human agent. */
export const chatSessions = sqliteTable('chat_sessions', {
    id: text('id').primaryKey(),
    visitor_id: text('visitor_id').notNull(),
    // bot = AI answering, waiting = human requested, live = agent active, closed = done
    status: text('status', { enum: ['bot', 'waiting', 'live', 'closed'] }).default('bot'),
    meta: text('meta', { mode: 'json' }),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
    last_message_at: text('last_message_at').default(sql`CURRENT_TIMESTAMP`),
});

/** Individual messages within a chat session. */
export const chatMessages = sqliteTable('chat_messages', {
    id: text('id').primaryKey(),
    session_id: text('session_id').notNull(),
    // user = visitor, assistant = AI bot, agent = human operator, system = notices
    role: text('role', { enum: ['user', 'assistant', 'agent', 'system'] }).notNull(),
    content: text('content').notNull(),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    // An open chat asks for its messages every few seconds.
    sessionIdx: index('chat_messages_session_idx').on(t.session_id),
}));

/** Cheap VIN-decoder results, cached by VIN (TTL enforced in app code). */
export const vinDecodes = sqliteTable('vin_decodes', {
    vin: text('vin').primaryKey(),
    data: text('data', { mode: 'json' }).notNull(),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

/** VIN lookup activity log — one row per free preview and per paid report, for
 *  the admin activity view. Best-effort write; never blocks the user request. */
export const lookups = sqliteTable('lookups', {
    id: text('id').primaryKey(),
    vin: text('vin').notNull(),
    type: text('type', { enum: ['preview', 'report'] }).notNull(),
    email: text('email'), //        set when the visitor is a signed-in user
    make: text('make'),
    model: text('model'),
    year: integer('year'),
    country: text('country'), //    cf-ipcountry
    ip_hash: text('ip_hash'), //    SHA-256 of IP (never the raw IP)
    records_found: integer('records_found'), // total records surfaced (preview) / data points (report)
    status: text('status', { enum: ['ok', 'cached', 'not_found', 'error'] }).default('ok'),
    test_mode: integer('test_mode', { mode: 'boolean' }).default(false),
    request_id: text('request_id'), // VinCheck X-Request-Id, for support/reconciliation
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
}, (t) => ({
    lookupsVinIdx: index('lookups_vin_idx').on(t.vin),
    lookupsTypeIdx: index('lookups_type_idx').on(t.type),
    lookupsEmailIdx: index('lookups_email_idx').on(t.email),
    lookupsCreatedIdx: index('lookups_created_idx').on(t.created_at),
}));

/** Per-IP rate-limit counters (anti-scrape for the free preview). */
export const rateLimits = sqliteTable('rate_limits', {
    key: text('key').primaryKey(),
    hits: integer('hits').default(0),
    window_start: text('window_start').default(sql`CURRENT_TIMESTAMP`),
});

/** Contact-form submissions, triaged from the admin inbox. */
export const contactMessages = sqliteTable('contact_messages', {
    id: text('id').primaryKey(),
    name: text('name'),
    email: text('email').notNull(),
    subject: text('subject'),
    message: text('message').notNull(),
    status: text('status', { enum: ['new', 'read', 'replied'] }).default('new'),
    created_at: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});
