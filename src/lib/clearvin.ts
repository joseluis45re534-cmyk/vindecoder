// ClearVin Vendor API adapter, server-side only (the credentials never reach the browser).
// Docs: https://www.clearvin.com/en/api-subscribers/docs/ and ClearVin's "VIN History
// Report API" guide v2.2.
//
// A bought report opens in two ways, both free: openReport() returns ClearVin's own page or
// PDF untouched, and openReportData() returns the same report as data, which our own design is
// made from (src/lib/own-report.ts). Which one customers see is a setting (getReportDesign()).
//
// Checked against the real API with a test token (17 Dec 2026): the preview calls its
// recall count `recallsCount`, and the web page comes inside JSON (`html_report`). Asked for no
// format, it answers with the whole report as data (`report`, 25 Dec 2026, 21 test cars).
//
// Cost: previewClearvin() is safe before payment. buyReport() uses a report credit on
// EVERY call (the API has no idempotency key), so only src/lib/clearvin-orders.ts may
// call it: that file makes sure a purchase is bought once. openReport() re-opens a
// bought report by its Report ID and is free.

import type { Env } from '@/db';
import { siteUrl } from '@/lib/cf';
import { normalizeVin, type PreviewResult } from '@/lib/vincheck';

const DEFAULT_BASE = 'https://www.clearvin.com/rest/vendor';
const PREVIEW_TIMEOUT_MS = 15_000;
/** Making a new report can be slow. Keep CLAIM_MS in clearvin-orders.ts above this. */
export const BUY_TIMEOUT_MS = 60_000;
const OPEN_TIMEOUT_MS = 45_000;

// ---------- Errors ----------

export type ClearvinProblem =
  | 'setup' //        credentials missing or refused, or the endpoint isn't in our package
  | 'invalid_vin'
  | 'not_found'
  | 'busy' //         requests-per-minute limit
  | 'limit' //        monthly report limit
  | 'outage'
  | 'timeout'
  | 'bad_answer' //   an answer we can't use
  | 'in_progress' //  another request is ordering the same report (clearvin-orders.ts)
  | 'gave_up'; //     too many unclear attempts (clearvin-orders.ts)

export class ClearvinError extends Error {
  problem: ClearvinProblem;
  constructor(problem: ClearvinProblem, message: string) {
    super(message);
    this.name = 'ClearvinError';
    this.problem = problem;
  }
}

/** ClearVin's documented errors: {status:"error", message} with these HTTP codes. */
function toError(status: number, message: string): ClearvinError {
  const m = message.toLowerCase();
  const say = (p: ClearvinProblem) => new ClearvinError(p, `${message || 'no message'} [${status}]`);
  if (/monthly limit/.test(m)) return say('limit');
  if (/api limit/.test(m) || status === 429) return say('busy');
  // Our request is wrong, not the VIN: their guide calls `format` required, and buyReport() leaves it out.
  if (status === 401 || status === 403 || (/\bformat\b/.test(m) && !/\bvin\b/.test(m))) return say('setup');
  if (status === 404 || /vin not found/.test(m)) return say('not_found');
  if (status === 400 || /is not valid/.test(m)) return say('invalid_vin');
  if (status >= 500 || /service unavailable/.test(m)) return say('outage');
  return say('bad_answer');
}

// ---------- Small helpers ----------

type AnyObj = Record<string, unknown>;
const obj = (v: unknown): AnyObj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as AnyObj) : {});
const str = (v: unknown): string | undefined =>
  v === null || v === undefined || String(v).trim() === '' ? undefined : String(v).trim();

/** A count sent as a number, a numeric string or the list itself. */
function count(v: unknown): number {
  const n = Array.isArray(v) ? v.length : Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** "SPORTS VAN" → "Sports Van"; text that isn't all capitals is left alone. */
function readable(v: unknown): string | undefined {
  const t = str(v);
  if (!t || t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/[a-z]+/g, (w) => (/^(suv|cuv|mpv|usa|uk|dr|hd|ev)$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)));
}

function log(call: string, started: number, outcome: string, vin?: string) {
  // Structured and secret-free, for support and for matching ClearVin's invoices.
  console.log('[clearvin]', JSON.stringify({ call, vin, ms: Date.now() - started, outcome, ts: new Date().toISOString() }));
}

// ---------- Credentials ----------

/**
 * Which credentials would be used. The one-month test token answers only for ClearVin's
 * test VINs, so it counts on a local copy of the site and nowhere else: on the live site
 * every customer would pay and then get an error.
 */
export function clearvinAccess(env: Partial<Env>): 'account' | 'test' | null {
  if (env.CLEARVIN_TEST_TOKEN && /^https?:\/\/localhost(:\d+)?$/.test(siteUrl(env))) return 'test';
  if (env.CLEARVIN_EMAIL && env.CLEARVIN_PASSWORD) return 'account';
  return null;
}

// The account's token (a JWT, valid 120 minutes) is kept per Worker instance. Only the
// finished value is shared: Workers can't await another request's pending fetch.
let session: { email: string; token: string; until: number } | null = null;
const RENEW_EARLY_MS = 10 * 60_000;

async function token(env: Partial<Env>, renew: boolean): Promise<string> {
  const access = clearvinAccess(env);
  if (access === 'test') return (env.CLEARVIN_TEST_TOKEN as string).trim();
  if (access !== 'account') throw new ClearvinError('setup', 'ClearVin credentials are not configured');
  const email = env.CLEARVIN_EMAIL as string;
  if (!renew && session && session.email === email && session.until > Date.now()) return session.token;

  const started = Date.now();
  const { res, bytes } = await send(env, '/login', PREVIEW_TIMEOUT_MS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: env.CLEARVIN_PASSWORD }),
  });
  const data = json(bytes);
  const value = str(data.token);
  log('login', started, res.ok && value ? 'ok' : `http_${res.status}`);
  if (!res.ok || !value) throw toError(res.ok ? 401 : res.status, str(data.message) || 'no token in the answer');
  const minutes = Number(/^(\d+)\s*m/i.exec(str(data.expiresIn) || '')?.[1]) || 120;
  session = { email, token: value, until: Date.now() + minutes * 60_000 - RENEW_EARLY_MS };
  return value;
}

// ---------- Requests ----------

interface Answer {
  res: Response;
  bytes: ArrayBuffer;
}

async function send(env: Partial<Env>, path: string, timeoutMs: number, init: RequestInit): Promise<Answer> {
  const base = (env.CLEARVIN_API_BASE || DEFAULT_BASE).replace(/\/$/, '');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response | undefined;
  try {
    res = await fetch(`${base}${path}`, { ...init, signal: ctrl.signal });
    return { res, bytes: await res.arrayBuffer() }; // the timer covers the body too
  } catch (err) {
    if (ctrl.signal.aborted) throw new ClearvinError('timeout', 'ClearVin did not answer in time');
    const why = (err as Error)?.message || 'network error';
    // Cut off half-way through the answer: whatever was asked for may have been done.
    throw res ? new ClearvinError('bad_answer', `the answer broke off: ${why}`) : new ClearvinError('outage', `could not reach ClearVin: ${why}`);
  } finally {
    clearTimeout(timer);
  }
}

async function get(env: Partial<Env>, path: string, query: Record<string, string>, timeoutMs: number): Promise<Answer> {
  for (let attempt = 1; ; attempt++) {
    const answer = await send(env, `${path}?${new URLSearchParams(query)}`, timeoutMs, {
      headers: { Authorization: `Bearer ${await token(env, attempt > 1)}` },
    });
    const { res, bytes } = answer;
    if (res.ok) return answer;
    const message = str(json(bytes).message) || '';
    // An expired or replaced token: sign in again, once. Nothing was ordered.
    if (res.status === 401 && attempt === 1 && clearvinAccess(env) === 'account' && /authorization header/i.test(message)) continue;
    throw toError(res.status, message);
  }
}

function json(bytes: ArrayBuffer): AnyObj {
  try {
    return obj(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return {};
  }
}

/** The `result` of a JSON answer ({status:"ok", result}); throws on {status:"error"}. */
function resultOf(bytes: ArrayBuffer, status: number): AnyObj {
  const data = json(bytes);
  if (data.status === 'error') throw toError(status, str(data.message) || '');
  if (!Object.keys(obj(data.result)).length) throw new ClearvinError('bad_answer', 'the answer has no result');
  return obj(data.result);
}

// ---------- Preview (free, our own layout) ----------

/** FREE. Same shape as the VinCheck preview, so the report page needs no second version. */
export async function previewClearvin(env: Partial<Env>, vin: string): Promise<PreviewResult> {
  const started = Date.now();
  try {
    const { res, bytes } = await get(env, '/preview', { vin }, PREVIEW_TIMEOUT_MS);
    const r = resultOf(bytes, res.status);
    const spec = obj(r.vinSpec);
    if (!str(spec.make) || !str(spec.model)) throw new ClearvinError('not_found', 'the preview names no vehicle');
    const photos = count(r.imagesAmount);
    const photo = str(r.previewImageURL);
    log('preview', started, 'ok', vin);
    return {
      provider: 'clearvin',
      vin,
      year: str(spec.year),
      make: str(spec.make),
      model: str(spec.model),
      trim: str(spec.trim),
      bodyStyle: readable(spec.style),
      engine: str(spec.engine),
      country: readable(spec.madeIn),
      msrp: str(spec.msrp)?.replace(/\s*USD$/i, ''),
      // The page labels this "Photo of this vehicle", so it needs photos on file.
      photoUrl: photos > 0 && photo && /^https:\/\//i.test(photo) ? photo : undefined,
      // ClearVin counts these categories before purchase. The page shows a category only
      // when its count is above 0, so a 0 here never reads as "none found". damagesCount
      // is the kinds of damage named in auction listings, not accident records (the report
      // can say "Accident & Damage: 0"), so ReportView labels it that way.
      recordsFound: {
        titleRecords: 0,
        accidentOrDamage: count(r.damagesCount),
        odometerReadings: 0,
        auctionRecords: count(r.auctionHistoryRecords),
        recalls: count(r.recallsCount ?? r.recalls),
        photos,
      },
      marketValue: null,
      testMode: clearvinAccess(env) === 'test',
    };
  } catch (err) {
    log('preview', started, err instanceof ClearvinError ? err.problem : 'error', vin);
    throw err;
  }
}

// ---------- Reports ----------

const REPORT_ID_RE = /^[A-Za-z0-9-]{4,64}$/;

/** PAID: orders a new report and returns its Report ID. Call through clearvin-orders.ts only. */
export async function buyReport(env: Partial<Env>, vin: string): Promise<string> {
  const started = Date.now();
  try {
    // Without a format ClearVin answers with JSON, the one answer that carries the ID.
    const { res, bytes } = await get(env, '/report', { vin }, BUY_TIMEOUT_MS);
    const r = resultOf(bytes, res.status);
    const answeredVin = normalizeVin(str(r.vin) || '');
    if (answeredVin && answeredVin !== vin) throw new ClearvinError('bad_answer', `asked for ${vin}, got a report for ${answeredVin}`);
    const id = [r.id, r.reportId].map(str).find((v) => v && REPORT_ID_RE.test(v));
    if (!id) throw new ClearvinError('bad_answer', `the report has no ID (fields: ${Object.keys(r).join(', ')})`);
    log('buy', started, `ok:${id}`, vin);
    return id;
  } catch (err) {
    log('buy', started, err instanceof ClearvinError ? `${err.problem}: ${err.message}` : 'error', vin);
    throw err;
  }
}

/** FREE: a bought report exactly as ClearVin made it, as a web page or a PDF. */
export async function openReport(env: Partial<Env>, reportId: string, format: 'html' | 'pdf'): Promise<{ body: ArrayBuffer | string; contentType: string }> {
  const started = Date.now();
  try {
    const { res, bytes } = await get(env, '/report', { reportId, format }, OPEN_TIMEOUT_MS);
    const contentType = format === 'pdf' ? 'application/pdf' : 'text/html; charset=utf-8';
    let body: ArrayBuffer | string = bytes;
    const start = new TextDecoder().decode(bytes.slice(0, 64)).trimStart();
    if (!start.startsWith(format === 'pdf' ? '%PDF' : '<')) {
      // The PDF is a plain file, but the page comes as {result: {id, vin, html_report}}.
      const r = resultOf(bytes, res.status);
      const page = format === 'html' && typeof r.html_report === 'string' ? r.html_report : '';
      if (!page.trimStart().startsWith('<')) throw new ClearvinError('bad_answer', `the answer is not ${format} (fields: ${Object.keys(r).join(', ')})`);
      if (str(r.id) && str(r.id) !== reportId) throw new ClearvinError('bad_answer', `asked for report ${reportId}, got ${str(r.id)}`);
      body = page;
    }
    log(`open_${format}`, started, 'ok');
    return { body, contentType };
  } catch (err) {
    log(`open_${format}`, started, err instanceof ClearvinError ? `${err.problem}: ${err.message}` : 'error');
    throw err;
  }
}

/** FREE: a bought report as data. `report` is what src/lib/clearvin-report.ts reads. */
export async function openReportData(env: Partial<Env>, vin: string, reportId: string): Promise<unknown> {
  const started = Date.now();
  try {
    const { res, bytes } = await get(env, '/report', { reportId }, OPEN_TIMEOUT_MS);
    const r = resultOf(bytes, res.status);
    if (str(r.id) !== reportId || normalizeVin(str(r.vin) || '') !== vin) {
      throw new ClearvinError('bad_answer', `asked for report ${reportId} of ${vin}, got ${str(r.id)} of ${str(r.vin)}`);
    }
    log('open_data', started, r.report ? 'ok' : `no report in the answer (fields: ${Object.keys(r).join(', ')})`, vin);
    return r.report;
  } catch (err) {
    log('open_data', started, err instanceof ClearvinError ? `${err.problem}: ${err.message}` : 'error', vin);
    throw err;
  }
}

// ---------- Connection test (admin) ----------

/** ClearVin's own documentation example, one of its approved test VINs. */
const EXAMPLE_VIN = '5TDYK3DC8DS290235';

/** Signs in and asks for one free preview. No report is ordered. */
export async function testConnection(env: Partial<Env>): Promise<{ ok: boolean; message: string }> {
  try {
    const p = await previewClearvin(env, EXAMPLE_VIN);
    return { ok: true, message: `ClearVin answered: ${[p.year, p.make, p.model].filter(Boolean).join(' ')}.` };
  } catch (err) {
    return { ok: false, message: err instanceof ClearvinError ? err.message : 'Unexpected error' };
  }
}
