// The model that writes blog drafts. Two interchangeable providers, both called
// with plain fetch (edge/Workers compatible):
//
//  - "openai": any OpenAI-compatible Responses API (POST {base}/responses). This
//    is how Codex models are reached through a gateway such as VNAI Pro
//    (OPENAI_BASE_URL=https://api.vibi.top/v1, model gpt-6.1-sol), or OpenAI itself.
//  - "anthropic": Claude via the Anthropic Messages API.
//
// Selection: BLOG_AI_PROVIDER ("openai" | "anthropic") when set; otherwise
// OpenAI-compatible when OPENAI_API_KEY is set, else Claude. The support chat
// (src/lib/chat.ts) is separate and always uses Claude.
//
// Secrets are only ever read from env and sent in the Authorization header —
// never logged, echoed in errors, or shown in the admin UI.

import type { Env } from '@/db';

export type WriterProvider = 'openai' | 'anthropic';

export const DEFAULT_OPENAI_BASE = 'https://api.openai.com/v1';
export const DEFAULT_OPENAI_MODEL = 'gpt-6.1-sol';
export const DEFAULT_ANTHROPIC_MODEL = 'claude-opus-4-8';
const EFFORTS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh'] as const;
type Effort = (typeof EFFORTS)[number];
const DEFAULT_EFFORT: Effort = 'medium';
// Reasoning tokens count against max_output_tokens on reasoning models, so the
// visible-text budget gets this much headroom on top.
const REASONING_HEADROOM = 16000;
const TIMEOUT_MS = 240_000;

export const WRITER_SETUP_HINT =
  'Set OPENAI_API_KEY (plus OPENAI_BASE_URL=https://api.vibi.top/v1 for the VNAI Pro gateway) or ANTHROPIC_API_KEY as a secret on the Cloudflare Pages project (Settings → Variables and Secrets), then redeploy.';

export interface WriterStatus {
  provider: WriterProvider | null;
  /** Human label, e.g. "gpt-6.1-sol via api.vibi.top". No secrets. */
  label: string;
  model: string;
  host: string;
  configured: boolean;
  /** Why it isn't configured (null when it is). */
  problem: string | null;
}

export interface WriteRequest {
  system: string;
  user: string;
  /** Budget for the visible answer. */
  maxTokens: number;
  /** Optional JSON Schema the answer must match (used where the provider supports it). */
  jsonSchema?: { name: string; schema: Record<string, unknown> };
}

/** Strip what people paste around a secret: whitespace, quotes, a "Bearer " prefix. */
function cleanSecret(v: string | undefined): string {
  return (v || '').trim().replace(/^["']|["']$/g, '').trim().replace(/^Bearer\s+/i, '').trim();
}

function openaiKey(env: Partial<Env>): string {
  return cleanSecret(env.OPENAI_API_KEY);
}

function openaiBase(env: Partial<Env>): string {
  let base = (cleanSecret(env.OPENAI_BASE_URL) || DEFAULT_OPENAI_BASE).replace(/\/+$/, '');
  // Accept a full request path pasted by mistake.
  base = base.replace(/\/(responses|chat\/completions)$/, '');
  // A bare gateway root ("https://api.vibi.top") → its API base ("https://api.vibi.top/v1").
  try {
    if (new URL(base).pathname === '/') base += '/v1';
  } catch {
    /* invalid URL — writerStatus reports it */
  }
  return base;
}

/** A one-line fix for the usual gateway failures, appended to the raw error. */
export function hintFor(status: number, body: string): string {
  if (/quota|balance|insufficient|credit/i.test(body)) {
    return " — the AI account is out of credit: top up the gateway account's Wallet page and check the key's quota.";
  }
  if (status === 410 || /moved/i.test(body)) {
    return ' — the gateway moved: set OPENAI_BASE_URL to its new address (ending in /v1) and OPENAI_API_KEY to a key issued there.';
  }
  if (status === 401) return ' — the key was rejected: check OPENAI_API_KEY (paste the key only, no "Bearer").';
  if (status === 404) return ' — wrong endpoint: OPENAI_BASE_URL should end in /v1 (e.g. https://api.vibi.top/v1).';
  if (status === 429) return ' — rate-limited: try again later or post fewer per run.';
  if (status === 524 || status === 504 || /timed? ?out/i.test(body)) {
    return ' — the gateway timed out before the model finished: try again, or set OPENAI_REASONING_EFFORT=low.';
  }
  if (status === 403 || /model/i.test(body)) {
    return ' — the key may not have access to this model: check its group/model list, or set OPENAI_MODEL.';
  }
  return '';
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function effortOf(env: Partial<Env>): Effort {
  const v = (env.OPENAI_REASONING_EFFORT || '').trim().toLowerCase();
  return (EFFORTS as readonly string[]).includes(v) ? (v as Effort) : DEFAULT_EFFORT;
}

/** Which provider writes drafts, and whether it's ready. Safe to show in the admin. */
export function writerStatus(env: Partial<Env>): WriterStatus {
  const pick = (env.BLOG_AI_PROVIDER || '').trim().toLowerCase();
  const wantOpenai = pick === 'openai' || pick === 'codex';
  const wantAnthropic = pick === 'anthropic' || pick === 'claude';

  let provider: WriterProvider | null = null;
  let problem: string | null = null;
  if (pick && !wantOpenai && !wantAnthropic) {
    problem = `BLOG_AI_PROVIDER="${pick}" is not recognized — use "openai" or "anthropic".`;
  } else if (wantOpenai || (!wantAnthropic && openaiKey(env))) {
    provider = 'openai';
    if (!openaiKey(env)) problem = 'BLOG_AI_PROVIDER is "openai" but OPENAI_API_KEY is not set.';
  } else if (wantAnthropic || env.ANTHROPIC_API_KEY) {
    provider = 'anthropic';
    if (!env.ANTHROPIC_API_KEY) problem = 'BLOG_AI_PROVIDER is "anthropic" but ANTHROPIC_API_KEY is not set.';
  } else {
    problem = `No blog-writing AI key. ${WRITER_SETUP_HINT}`;
  }

  if (provider === 'openai') {
    const base = openaiBase(env);
    if (!problem && !/^https:\/\//.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(base)) {
      problem = 'OPENAI_BASE_URL must be an https:// URL ending in /v1 (e.g. https://api.vibi.top/v1).';
    }
    const model = (env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL).trim();
    const host = hostOf(base);
    return { provider, model, host, label: `${model} via ${host}`, configured: !problem, problem };
  }
  if (provider === 'anthropic') {
    const model = (env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL).trim();
    return { provider, model, host: 'api.anthropic.com', label: `${model} (Claude)`, configured: !problem, problem };
  }
  return { provider: null, model: '', host: '', label: 'not configured', configured: false, problem };
}

/** Error text from a provider, trimmed and with anything key-shaped masked. */
function safeError(prefix: string, status: number, body: string, hint = ''): Error {
  let detail = body;
  try {
    // Gateways wrap the reason as {"error":{"message":"..."}} — show just that.
    const j = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
    detail = (typeof j.error === 'string' ? j.error : j.error?.message) || j.message || body;
  } catch {
    detail = body.replace(/<[^>]+>/g, ' ');
  }
  const clean = detail
    .replace(/\s+/g, ' ')
    .replace(/\b(sk|sk-ant|sk-proj)-[A-Za-z0-9_-]{8,}/g, '[redacted]')
    .trim()
    .slice(0, 300);
  return new Error(`${prefix} ${status}: ${clean}${hint}`);
}

async function callOpenAI(env: Partial<Env>, req: WriteRequest, model: string): Promise<string> {
  const base = openaiBase(env);
  const effort = effortOf(env);
  const body: Record<string, unknown> = {
    model,
    instructions: req.system,
    input: req.user,
    max_output_tokens: req.maxTokens + (effort === 'none' ? 0 : REASONING_HEADROOM),
    reasoning: { effort },
    store: false,
  };
  if (req.jsonSchema) {
    body.text = {
      format: { type: 'json_schema', name: req.jsonSchema.name, strict: true, schema: req.jsonSchema.schema },
    };
  }

  // Streamed: gateways behind Cloudflare (e.g. api.vibi.top) cut a request off
  // with HTTP 524 when no bytes arrive for 100 s, and a full draft with
  // reasoning can take longer than that. A stream starts sending at once.
  body.stream = true;
  const res = await fetch(`${base}/responses`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'text/event-stream',
      authorization: `Bearer ${openaiKey(env)}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch((err: unknown) => {
    throw unreachable(base, err);
  });
  if (!res.ok) {
    const text = await res.text();
    throw safeError(`AI API error (${hostOf(base)})`, res.status, text, hintFor(res.status, text));
  }

  // A gateway that ignores "stream" answers with plain JSON.
  if (!(res.headers.get('content-type') || '').includes('text/event-stream')) {
    return textOf((await res.json()) as OpenAIResponse, '');
  }

  let streamed = '';
  let final: OpenAIResponse | null = null;
  try {
    for await (const ev of sseEvents(res.body)) {
      const type = String(ev.type || '');
      if (type === 'response.output_text.delta' && typeof ev.delta === 'string') streamed += ev.delta;
      else if (type === 'response.completed' || type === 'response.incomplete' || type === 'response.failed') {
        final = (ev.response as OpenAIResponse) || {};
      } else if (type === 'error') {
        const msg = String(ev.message || (ev.error as { message?: string } | undefined)?.message || 'stream error');
        throw safeError(`AI API error (${hostOf(base)})`, Number(ev.status) || 0, JSON.stringify({ error: { message: msg } }), hintFor(0, msg));
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('AI API error')) throw err;
    throw unreachable(base, err);
  }
  if (!final) {
    if (streamed) throw new Error('Model stopped early (stream closed) — the draft was cut off and was not saved.');
    throw new Error(`AI API error (${hostOf(base)}): the stream ended without a response`);
  }
  return textOf(final, streamed);
}

interface OpenAIResponse {
  status?: string;
  error?: { message?: string } | null;
  incomplete_details?: { reason?: string } | null;
  output_text?: string;
  output?: { type: string; content?: { type: string; text?: string; refusal?: string }[] }[];
}

function unreachable(base: string, err: unknown): Error {
  const why = err instanceof Error && err.name === 'TimeoutError' ? `no answer within ${TIMEOUT_MS / 1000}s` : String(err);
  return new Error(`AI API unreachable (${hostOf(base)}): ${why}`);
}

/** The answer text of a finished Responses API object (or the streamed text). */
function textOf(data: OpenAIResponse, streamed: string): string {
  if (data.error?.message) throw new Error(`AI API error: ${data.error.message.slice(0, 300)}${hintFor(0, data.error.message)}`);

  const parts = (data.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []);
  const refusal = parts.find((c) => c.type === 'refusal');
  if (refusal) throw new Error(`Model declined: ${(refusal.refusal || '').slice(0, 200)}`);
  const text =
    parts
      .filter((c) => c.type === 'output_text')
      .map((c) => c.text || '')
      .join('') ||
    data.output_text ||
    streamed;

  if (data.status === 'incomplete') {
    const why = data.incomplete_details?.reason || 'unknown';
    throw new Error(`Model stopped early (${why}) — the draft was cut off and was not saved.`);
  }
  if (data.status === 'failed') throw new Error('AI API error: the model run failed');
  if (!text) throw new Error('Model returned no text');
  return text;
}

/** Parse a server-sent-events body into its JSON "data:" payloads. */
async function* sseEvents(body: ReadableStream<Uint8Array> | null): AsyncGenerator<Record<string, unknown>> {
  if (!body) return;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  const parse = (block: string): Record<string, unknown> | null => {
    const data = block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trimStart())
      .join('\n');
    if (!data || data === '[DONE]') return null;
    try {
      const j = JSON.parse(data) as Record<string, unknown>;
      return j && typeof j === 'object' ? j : null;
    } catch {
      return null;
    }
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buf += decoder.decode(value, { stream: true }).replace(/\r\n?/g, '\n');
    let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const ev = parse(buf.slice(0, i));
      buf = buf.slice(i + 2);
      if (ev) yield ev;
    }
    if (done) break;
  }
  const last = parse(buf.trim());
  if (last) yield last;
}

async function callAnthropic(env: Partial<Env>, req: WriteRequest, model: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY || '',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: req.maxTokens,
      system: req.system,
      messages: [{ role: 'user', content: req.user }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw safeError('Claude API error', res.status, await res.text());

  const data = (await res.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string };
  const text = (data.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text || '')
    .join('');
  if (data.stop_reason === 'max_tokens') {
    throw new Error('Model stopped early (max_tokens) — the draft was cut off and was not saved.');
  }
  if (!text) throw new Error('Claude returned no text content');
  return text;
}

/** Run one prompt on the configured writer and return its text answer. */
export async function writeText(env: Partial<Env>, req: WriteRequest): Promise<{ text: string; model: string }> {
  const s = writerStatus(env);
  if (!s.configured || !s.provider) throw new Error(s.problem || 'Blog-writing AI is not configured');
  const text = s.provider === 'openai' ? await callOpenAI(env, req, s.model) : await callAnthropic(env, req, s.model);
  return { text, model: s.label };
}
