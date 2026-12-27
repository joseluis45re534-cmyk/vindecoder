'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DEFAULT_SCHEDULE, MAX_POSTS_PER_DAY, publishTimes, type BlogSchedule } from '@/lib/blog-schedule';
import { Loader2, Trash2, Play, Save, CalendarClock, ListPlus, Database, Sparkles, Check, X, Globe } from 'lucide-react';
import { adminError, adminFetch } from '@/lib/admin-fetch';

interface KeywordRow {
  id: string;
  term: string;
  status: string;
  intent?: string | null;
  priority?: number | null;
  search_volume?: number | null;
  difficulty?: number | null;
  cluster?: string | null;
  source?: string | null;
  created_at: string;
}

const CLUSTERS: { key: string; label: string }[] = [
  { key: 'brands', label: 'Brands + models' },
  { key: 'checks', label: 'Checks / salvage / title' },
  { key: 'how-to', label: 'How-to / informational' },
  { key: 'problems', label: 'Problems + comparisons' },
];

/** Neurons of one FLUX.2 [dev] picture (blog-images.ts), for the budget hint only. */
const PER_PICTURE = 2423;
const FREE_NEURONS = 10_000;

const clock = (minutes: number) =>
  `${((Math.floor(minutes / 60) + 11) % 12) + 1}:${String(minutes % 60).padStart(2, '0')} ${minutes < 720 ? 'am' : 'pm'}`;

const TIMEZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'UTC'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const KW_STATUS: Record<string, string> = {
  candidate: 'bg-violet-50 text-violet-700',
  queued: 'bg-blue-50 text-blue-700',
  drafting: 'bg-amber-50 text-amber-700',
  done: 'bg-emerald-50 text-emerald-700',
  skipped: 'bg-slate-100 text-slate-500',
};

export default function BlogAutomation() {
  const [live, setLive] = useState(true);
  const [rows, setRows] = useState<KeywordRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const [kwMsg, setKwMsg] = useState('');
  const [schedule, setSchedule] = useState<BlogSchedule>(DEFAULT_SCHEDULE);
  const [loaded, setLoaded] = useState({ schedule: false, competitors: false }); // never save what we haven't read
  const [neuronsToday, setNeuronsToday] = useState(0);
  const [savingSched, setSavingSched] = useState(false);
  const [schedMsg, setSchedMsg] = useState('');
  const [running, setRunning] = useState(false);
  const [runQty, setRunQty] = useState(1);
  const [runLog, setRunLog] = useState<string[]>([]);
  const stopRun = useRef(false);
  const router = useRouter();
  // Keyword discovery (DataForSEO)
  const [selClusters, setSelClusters] = useState<string[]>(CLUSTERS.map((c) => c.key));
  const [minVolume, setMinVolume] = useState(50);
  const [maxDifficulty, setMaxDifficulty] = useState(45);
  const [discovering, setDiscovering] = useState(false);
  const [discoverMsg, setDiscoverMsg] = useState('');
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [reviewMsg, setReviewMsg] = useState('');
  // Competitor keyword mining (DataForSEO ranked keywords)
  const [competitors, setCompetitors] = useState<string[]>([]);
  const [maxCompetitors, setMaxCompetitors] = useState(15);
  const [compText, setCompText] = useState('');
  const [savingComp, setSavingComp] = useState(false);
  const [maxPosition, setMaxPosition] = useState(20);
  const [onTopicOnly, setOnTopicOnly] = useState(true);
  const [mining, setMining] = useState(false);
  const [compMsg, setCompMsg] = useState('');

  const loadKeywords = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/blog/keywords');
      if (!res.ok) return;
      const d = (await res.json()) as { live: boolean; rows: KeywordRow[]; counts: Record<string, number> };
      setLive(d.live);
      setRows(d.rows || []);
      setCounts(d.counts || {});
    } catch {
      /* noop */
    }
  }, []);

  const loadSchedule = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/blog/schedule');
      const d = (await res.json()) as { schedule?: BlogSchedule; neuronsUsedToday?: number };
      if (!res.ok || !d.schedule) throw new Error();
      setSchedule(d.schedule);
      setLoaded((l) => ({ ...l, schedule: true }));
      setNeuronsToday(d.neuronsUsedToday || 0);
    } catch {
      setSchedMsg('The saved schedule could not be loaded, so it cannot be changed right now. Please reload the page.');
    }
  }, []);

  const loadCompetitors = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/blog/competitors');
      const d = (await res.json()) as { domains?: string[]; max?: number };
      if (!res.ok || !d.domains) throw new Error();
      setCompetitors(d.domains);
      setLoaded((l) => ({ ...l, competitors: true }));
      if (d.max) setMaxCompetitors(d.max);
    } catch {
      setCompMsg('The saved list could not be loaded. Please reload the page before you change it.');
    }
  }, []);

  useEffect(() => {
    loadKeywords();
    loadSchedule();
    loadCompetitors();
  }, [loadKeywords, loadSchedule, loadCompetitors]);

  // Save the whole list; the server normalizes ("https://www.x.com/a" → "x.com").
  const saveCompetitors = async (domains: string[]) => {
    setSavingComp(true);
    setCompMsg('');
    try {
      const res = await adminFetch('/api/admin/blog/competitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains }),
      });
      const d = (await res.json().catch(() => ({}))) as { domains?: string[]; rejected?: string[]; error?: string };
      if (res.ok && d.domains) {
        setCompetitors(d.domains);
        setCompMsg(d.rejected?.length ? `Not a valid competitor domain: ${d.rejected.join(', ')}` : '');
        return true;
      }
      setCompMsg(adminError(res, d, 'Could not save competitors.'));
    } catch {
      setCompMsg('Could not save competitors — network error.');
    } finally {
      setSavingComp(false);
    }
    return false;
  };

  const addCompetitors = async () => {
    const parts = compText.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length || savingComp || !loaded.competitors) return;
    if (await saveCompetitors([...competitors, ...parts])) setCompText('');
  };

  const removeCompetitor = (domain: string) => saveCompetitors(competitors.filter((c) => c !== domain));

  const mineCompetitors = async () => {
    if (mining || !competitors.length) return;
    setMining(true);
    setCompMsg(`Pulling rankings for ${competitors.length} domain(s)…`);
    try {
      const res = await adminFetch('/api/admin/blog/keywords/competitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minVolume, maxDifficulty, maxPosition, onTopicOnly }),
      });
      const d = (await res.json().catch(() => ({}))) as {
        inserted?: number; candidates?: number; fetched?: number; skippedExisting?: number; skippedFiltered?: number;
        skippedDuplicate?: number; domains?: { domain: string; fetched: number; error?: string }[]; error?: string; errors?: string[];
      };
      const perDomain = (d.domains || []).map((x) => `${x.domain}: ${x.error ? 'error' : x.fetched}`).join(' · ');
      if (res.ok) {
        const warn = d.errors?.length ? ` Problems: ${d.errors.join('; ')}` : '';
        setCompMsg(
          `Added ${d.inserted ?? 0} candidate(s) from ${d.fetched ?? 0} ranking terms (${perDomain}). Dropped: ` +
            `${d.skippedFiltered ?? 0} off-topic/brand, ${d.skippedDuplicate ?? 0} same-intent duplicates, ` +
            `${d.skippedExisting ?? 0} already tracked or covered by a page.${warn}`,
        );
        await loadKeywords();
      } else {
        setCompMsg(adminError(res, { error: d.error || d.errors?.[0] }, 'Competitor discovery failed.'));
      }
    } catch {
      setCompMsg('Competitor discovery failed — network error.');
    } finally {
      setMining(false);
    }
  };

  const addKeywords = async () => {
    if (!text.trim() || adding) return;
    setAdding(true);
    setKwMsg('');
    try {
      const res = await adminFetch('/api/admin/blog/keywords', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const d = (await res.json().catch(() => ({}))) as { added?: number; skipped?: number; error?: string };
      if (res.ok) {
        setKwMsg(`Added ${d.added}${d.skipped ? `, skipped ${d.skipped} duplicate(s)` : ''}.`);
        setText('');
        await loadKeywords();
      } else setKwMsg(adminError(res, d, 'Failed to add.'));
    } catch {
      setKwMsg('Network error: nothing was added. Try again.');
    } finally {
      setAdding(false);
    }
  };

  const del = async (id: string) => {
    await adminFetch(`/api/admin/blog/keywords?id=${id}`, { method: 'DELETE' });
    await loadKeywords();
  };

  const discover = async () => {
    if (discovering || !selClusters.length) return;
    setDiscovering(true);
    setDiscoverMsg('Researching keywords…');
    try {
      const res = await adminFetch('/api/admin/blog/keywords/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clusters: selClusters, minVolume, maxDifficulty, onTopicOnly }),
      });
      const d = (await res.json().catch(() => ({}))) as {
        inserted?: number; candidates?: number; apiCalls?: number; fetched?: number; skippedExisting?: number;
        skippedFiltered?: number; skippedDuplicate?: number; error?: string; errors?: string[];
      };
      if (res.ok) {
        const warn = d.errors?.length ? ` Problems: ${d.errors.join('; ')}` : '';
        setDiscoverMsg(
          `Added ${d.inserted ?? 0} candidate(s) from ${d.fetched ?? 0} terms (${d.apiCalls ?? 0} API calls). Dropped: ` +
            `${d.skippedFiltered ?? 0} off-topic/brand, ${d.skippedDuplicate ?? 0} same-intent duplicates, ` +
            `${d.skippedExisting ?? 0} already tracked or covered by a page.${warn}`,
        );
        await loadKeywords();
      } else {
        setDiscoverMsg(adminError(res, { error: d.error || d.errors?.[0] }, 'Discovery failed.'));
      }
    } catch {
      setDiscoverMsg('Discovery failed — network error.');
    } finally {
      setDiscovering(false);
    }
  };

  // Approve (→ queued) or reject candidates and say what happened: this used to
  // ignore the answer, so a failed "Approve all" looked like a dead button.
  const review = async (ids: string[], action: 'approve' | 'reject') => {
    if (!ids.length) return;
    setReviewMsg('');
    setBusyIds((b) => ({ ...b, ...Object.fromEntries(ids.map((id) => [id, true])) }));
    try {
      const res = await adminFetch('/api/admin/blog/keywords', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ids.length === 1 ? { id: ids[0], action } : { ids, action }),
      });
      const d = (await res.json().catch(() => ({}))) as { updated?: number; error?: string };
      if (!res.ok) {
        setReviewMsg(adminError(res, d, `Could not ${action} (server answered ${res.status}). Nothing was changed.`));
        return;
      }
      if (ids.length > 1) {
        const n = d.updated ?? 0;
        const kw = `${n} keyword${n === 1 ? '' : 's'}`;
        setReviewMsg(action === 'approve' ? `Approved ${kw}: they are in the queue below.` : `Rejected ${kw}.`);
      }
      await loadKeywords();
    } catch {
      setReviewMsg('Network error: nothing was changed. Try again.');
    } finally {
      setBusyIds((b) => {
        const next = { ...b };
        for (const id of ids) delete next[id];
        return next;
      });
    }
  };

  const toggleCluster = (key: string) =>
    setSelClusters((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  const upd = (patch: Partial<BlogSchedule>) => setSchedule((s) => (s ? { ...s, ...patch } : s));

  const saveSchedule = async () => {
    if (!loaded.schedule || savingSched) return;
    setSavingSched(true);
    setSchedMsg('');
    try {
      const res = await adminFetch('/api/admin/blog/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule),
      });
      const d = (await res.json().catch(() => ({}))) as { schedule?: BlogSchedule; rescheduled?: number | null; error?: string };
      if (res.ok && d.schedule) {
        setSchedule(d.schedule);
        setSchedMsg(d.rescheduled ? `Saved. ${d.rescheduled} scheduled post${d.rescheduled === 1 ? '' : 's'} moved to the new times.` : 'Schedule saved.');
        router.refresh();
      } else setSchedMsg(adminError(res, d, 'Failed to save.'));
    } catch {
      setSchedMsg('Network error: the schedule was not saved. Try again.');
    } finally {
      setSavingSched(false);
    }
  };

  // One request per article: each takes a few minutes, and a closed tab stops after the current one.
  const runNow = async () => {
    if (running) return;
    setRunning(true);
    stopRun.current = false;
    const log: string[] = [];
    const say = (line: string) => {
      log.push(line);
      setRunLog([...log]);
    };
    try {
      for (let n = 1; n <= runQty && !stopRun.current; n++) {
        setRunLog([...log, `Writing article ${n} of ${runQty}… (2 to 5 minutes)`]);
        const res = await adminFetch('/api/admin/blog/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const d = (await res.json().catch(() => ({ error: 'The connection was cut. Reload the page: the article may still arrive.' }))) as {
          error?: string;
          draft?: {
            keyword: string; title?: string; words?: number; qualityScore?: number; status?: string; publishAt?: string;
            notes?: string[]; error?: string; noCredit?: boolean;
          } | null;
        };
        if (!res.ok || d.error) {
          say(adminError(res, d, 'Failed.'));
          break;
        }
        if (!d.draft) {
          say('No queued keywords left: approve or add some above.');
          break;
        }
        if (d.draft.error) {
          say(`"${d.draft.keyword}" failed: ${d.draft.error}`);
          if (d.draft.noCredit) break;
          continue;
        }
        const next =
          d.draft.status === 'scheduled' && d.draft.publishAt
            ? `goes live ${new Date(d.draft.publishAt).toLocaleString()}`
            : `waits for review${d.draft.notes?.length ? `: ${d.draft.notes.join(' ')}` : ''}`;
        say(`"${d.draft.title}": ${d.draft.words?.toLocaleString('en-US')} words, quality ${d.draft.qualityScore}/100, ${next}`);
        await loadKeywords();
        router.refresh();
      }
    } catch {
      say('Network error.');
    } finally {
      setRunning(false);
    }
  };

  const card = 'bg-white rounded-2xl border border-slate-100 shadow-sm p-6';
  const input = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400';

  // Split discovered candidates (awaiting review) from the working backlog.
  const candidates = rows.filter((r) => r.status === 'candidate');
  const backlogRows = rows.filter((r) => r.status !== 'candidate');
  const reviewBusy = Object.keys(busyIds).length > 0;

  return (
    <div className="space-y-6">
      {!live && (
        <div className="flex items-start gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
          <Database className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>Connect the D1 database to store the keyword backlog and schedule. Until then, changes won&apos;t persist.</span>
        </div>
      )}

      {/* Keyword discovery (DataForSEO) */}
      <div className={card}>
        <div className="flex items-center gap-2 mb-1">
          <Sparkles className="w-5 h-5 text-violet-600" aria-hidden="true" />
          <h3 className="font-bold text-slate-900">Discover keywords</h3>
        </div>
        <p className="text-sm text-slate-500 mb-3">
          Mine DataForSEO for new search terms in your categories. Results land below as review candidates — approve the ones worth writing.
        </p>
        <div className="flex flex-wrap gap-2 mb-3">
          {CLUSTERS.map((c) => {
            const on = selClusters.includes(c.key);
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => toggleCluster(c.key)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors ${on ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'}`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Min volume/mo</span>
            <input type="number" min={0} step={10} value={minVolume} onChange={(e) => setMinVolume(Number(e.target.value))} className={`mt-1 w-28 ${input}`} />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Max difficulty ({maxDifficulty})</span>
            <input type="range" min={0} max={100} value={maxDifficulty} onChange={(e) => setMaxDifficulty(Number(e.target.value))} className="mt-2 w-40 accent-violet-600 block" />
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 pb-2">
            <input type="checkbox" checked={onTopicOnly} onChange={(e) => setOnTopicOnly(e.target.checked)} className="h-4 w-4 accent-violet-600" />
            VIN / vehicle-history topics only
          </label>
          <button
            type="button"
            onClick={discover}
            disabled={discovering || !selClusters.length}
            className="inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-xl"
          >
            {discovering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Discover
          </button>
          {discoverMsg && <span className="text-xs text-slate-500 max-w-md">{discoverMsg}</span>}
        </div>
      </div>

      {/* Competitor keywords (DataForSEO ranked keywords) */}
      <div className={card}>
        <div className="flex items-center gap-2 mb-1">
          <Globe className="w-5 h-5 text-violet-600" aria-hidden="true" />
          <h3 className="font-bold text-slate-900">Competitor keywords</h3>
          <span className="ml-auto text-xs text-slate-400">{competitors.length}/{maxCompetitors}</span>
        </div>
        <p className="text-sm text-slate-500 mb-3">
          Add competitor domains to pull the Google keywords they rank for. We keep VIN and vehicle-history topics, drop brand names
          and local/shopping terms, and add the rest below as review candidates. Approved ones are written up by the schedule. Saved
          competitors are also re-checked every Monday.
        </p>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {competitors.map((c) => (
            <span key={c} className="inline-flex items-center gap-1 text-xs font-semibold bg-violet-50 text-violet-700 pl-3 pr-1.5 py-1 rounded-full">
              {c}
              <button
                type="button"
                onClick={() => removeCompetitor(c)}
                disabled={savingComp || mining}
                aria-label={`Remove ${c}`}
                className="inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-violet-100 disabled:opacity-50"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {!competitors.length && <span className="text-xs text-slate-400">No competitors yet.</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <input
            type="text"
            value={compText}
            onChange={(e) => setCompText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCompetitors();
              }
            }}
            placeholder="competitor.com, another-site.com"
            aria-label="Competitor domains"
            className={`${input} max-w-sm`}
          />
          <button
            type="button"
            onClick={addCompetitors}
            disabled={savingComp || !loaded.competitors || !compText.trim() || competitors.length >= maxCompetitors}
            className="inline-flex items-center gap-2 bg-white border border-slate-200 hover:border-violet-300 disabled:opacity-50 text-slate-700 font-semibold text-sm px-4 py-2 rounded-xl"
          >
            {savingComp ? <Loader2 className="w-4 h-4 animate-spin" /> : <ListPlus className="w-4 h-4" />} Add
          </button>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">They rank in</span>
            <select value={maxPosition} onChange={(e) => setMaxPosition(Number(e.target.value))} className={`mt-1 w-32 ${input}`}>
              <option value={10}>Top 10</option>
              <option value={20}>Top 20</option>
              <option value={50}>Top 50</option>
            </select>
          </label>
          <button
            type="button"
            onClick={mineCompetitors}
            disabled={mining || savingComp || !competitors.length}
            className="inline-flex items-center gap-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-xl"
          >
            {mining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Find competitor keywords
          </button>
        </div>
        <p className="text-[11px] text-slate-400 mt-2">Uses the Min volume, Max difficulty and topic filter set above.</p>
        {compMsg && <p className="text-xs text-slate-600 mt-2" role="status">{compMsg}</p>}
      </div>

      {/* Candidate review (kept on screen after "Approve all" so its result stays visible) */}
      {(candidates.length > 0 || reviewMsg) && (
        <div className={card}>
          <div className="flex items-center gap-2 mb-3">
            <Check className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            <h3 className="font-bold text-slate-900">Review candidates</h3>
            {candidates.length > 0 && (
              <span className="ml-auto flex items-center gap-2">
                {reviewBusy && <Loader2 className="w-4 h-4 animate-spin text-slate-400" aria-label="Saving" />}
                <button
                  type="button"
                  onClick={() => review(candidates.map((c) => c.id), 'approve')}
                  disabled={reviewBusy}
                  className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 px-3 py-1.5 rounded-lg"
                >
                  Approve all ({candidates.length})
                </button>
                <button
                  type="button"
                  onClick={() => review(candidates.map((c) => c.id), 'reject')}
                  disabled={reviewBusy}
                  className="text-xs font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 px-3 py-1.5 rounded-lg"
                >
                  Reject all
                </button>
              </span>
            )}
          </div>
          {reviewMsg && <p className="text-sm text-slate-700 bg-slate-50 rounded-xl px-3 py-2 mb-3" role="status">{reviewMsg}</p>}
          {candidates.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead className="text-left text-slate-400 text-xs">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Keyword</th>
                  <th className="py-2 px-2 font-semibold">Vol/mo</th>
                  <th className="py-2 px-2 font-semibold">Diff.</th>
                  <th className="py-2 px-2 font-semibold">Intent</th>
                  <th className="py-2 px-2 font-semibold">Source</th>
                  <th className="py-2 pl-2 font-semibold text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidates.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50">
                    <td className="py-2 pr-3 text-slate-800 font-medium">{k.term}</td>
                    <td className="py-2 px-2 text-slate-600">{k.search_volume?.toLocaleString() ?? '—'}</td>
                    <td className="py-2 px-2 text-slate-600">{k.difficulty ?? '—'}</td>
                    <td className="py-2 px-2 text-slate-500 capitalize">{k.intent || '—'}</td>
                    <td className="py-2 px-2 text-slate-400">
                      {k.source?.startsWith('competitor:') ? k.source.slice('competitor:'.length).replace(/,/g, ', ') : k.cluster || '—'}
                    </td>
                    <td className="py-2 pl-2">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => review([k.id], 'approve')}
                          disabled={busyIds[k.id]}
                          aria-label="Approve keyword"
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {busyIds[k.id] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => review([k.id], 'reject')}
                          disabled={busyIds[k.id]}
                          aria-label="Reject keyword"
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-400 hover:bg-slate-200 disabled:opacity-50"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </div>
      )}

      {/* Keyword backlog */}
      <div className={card}>
        <div className="flex items-center gap-2 mb-1">
          <ListPlus className="w-5 h-5 text-blue-600" aria-hidden="true" />
          <h3 className="font-bold text-slate-900">Keyword backlog</h3>
          <span className="ml-auto text-xs text-slate-500">{counts.candidate ? `${counts.candidate} to review · ` : ''}{counts.queued || 0} queued · {counts.done || 0} done</span>
        </div>
        <p className="text-sm text-slate-500 mb-3">Add one keyword or paste a bulk list (one per line, or comma-separated).</p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder={'how to check a salvage title\nused car inspection checklist\nwhat is a clean title'}
          className={`${input} resize-y font-mono`}
        />
        <div className="flex items-center gap-3 mt-2">
          <button
            type="button"
            onClick={addKeywords}
            disabled={adding || !text.trim()}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-xl"
          >
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <ListPlus className="w-4 h-4" />} Add to backlog
          </button>
          {kwMsg && <span className="text-xs text-slate-500">{kwMsg}</span>}
        </div>

        {backlogRows.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-100 max-h-64 overflow-y-auto border border-slate-100 rounded-xl">
            {backlogRows.map((k) => (
              <li key={k.id} className="flex items-center gap-2 px-3 py-2">
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize shrink-0 ${KW_STATUS[k.status] || 'bg-slate-100'}`}>{k.status}</span>
                <span className="text-sm text-slate-700 truncate flex-1">{k.term}</span>
                <button type="button" onClick={() => del(k.id)} aria-label="Delete keyword" className="text-slate-300 hover:text-red-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Schedule */}
      {schedule && (
        <div className={card}>
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="w-5 h-5 text-violet-600" aria-hidden="true" />
            <h3 className="font-bold text-slate-900">Schedule</h3>
            <label className="ml-auto inline-flex items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" checked={schedule.enabled} onChange={(e) => upd({ enabled: e.target.checked })} className="h-4 w-4 accent-blue-600" />
              Enabled
            </label>
          </div>

          <p className="text-sm font-semibold text-slate-900">Writing</p>
          <p className="text-xs text-slate-500 mt-0.5 mb-3">When a batch of drafts starts. The hourly cron writes them one at a time, one per hour.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Frequency</span>
              <select value={schedule.mode} onChange={(e) => upd({ mode: e.target.value as BlogSchedule['mode'] })} className={`mt-1 ${input}`}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="interval">Every N hours</option>
                <option value="on_trigger">On every cron trigger</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Drafts per batch</span>
              <input type="number" min={1} max={10} value={schedule.qtyPerRun} onChange={(e) => upd({ qtyPerRun: Number(e.target.value) })} className={`mt-1 ${input}`} />
            </label>

            {schedule.mode === 'weekly' && (
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Day of week</span>
                <select value={schedule.weekday} onChange={(e) => upd({ weekday: Number(e.target.value) })} className={`mt-1 ${input}`}>
                  {WEEKDAYS.map((d, i) => (
                    <option key={d} value={i}>{d}</option>
                  ))}
                </select>
              </label>
            )}

            {schedule.mode === 'interval' && (
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Every (hours)</span>
                <input type="number" min={1} max={168} value={schedule.intervalHours} onChange={(e) => upd({ intervalHours: Number(e.target.value) })} className={`mt-1 ${input}`} />
              </label>
            )}
          </div>

          <div className="mt-5 pt-5 border-t border-slate-100">
            <p className="text-sm font-semibold text-slate-900">Publishing</p>
            <p className="text-xs text-slate-500 mt-0.5 mb-3">
              Scheduled posts go live at {publishTimes(schedule).map(clock).join(', ')}. Saving a new pace moves the posts already on the calendar.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Posts per day</span>
                <input type="number" min={1} max={MAX_POSTS_PER_DAY} value={schedule.postsPerDay} onChange={(e) => upd({ postsPerDay: Number(e.target.value) })} className={`mt-1 ${input}`} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">First post (and writing) at</span>
                <input type="time" value={schedule.timeOfDay} onChange={(e) => upd({ timeOfDay: e.target.value })} className={`mt-1 ${input}`} />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Timezone</span>
                <select value={schedule.timezone} onChange={(e) => upd({ timezone: e.target.value })} className={`mt-1 ${input}`}>
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={schedule.autoPublish} onChange={(e) => upd({ autoPublish: e.target.checked })} className="h-4 w-4 accent-blue-600" />
                Put good drafts on the calendar by themselves (else hold for review)
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Min quality to publish ({schedule.minQualityToPublish}/100)</span>
                <input type="range" min={0} max={100} value={schedule.minQualityToPublish} onChange={(e) => upd({ minQualityToPublish: Number(e.target.value) })} className="mt-2 w-full accent-blue-600" disabled={!schedule.autoPublish} />
              </label>
            </div>
          </div>

          <div className="mt-5 pt-5 border-t border-slate-100">
            <p className="text-sm font-semibold text-slate-900">Pictures</p>
            <label className="block mt-3 max-w-xs">
              <span className="text-sm font-medium text-slate-700">New pictures: neurons per day</span>
              <input type="number" min={0} max={200000} step={1000} value={schedule.imageNeuronsPerDay} onChange={(e) => upd({ imageNeuronsPerDay: Number(e.target.value) })} className={`mt-1 ${input}`} />
            </label>
            <p className="text-xs text-slate-500 mt-2">
              About {Math.floor(schedule.imageNeuronsPerDay / PER_PICTURE)} new pictures a day ({PER_PICTURE.toLocaleString('en-US')} neurons each; {neuronsToday.toLocaleString('en-US')} used
              today, UTC). Cloudflare gives {FREE_NEURONS.toLocaleString('en-US')} a day for free
              {schedule.imageNeuronsPerDay > FREE_NEURONS
                ? `; the rest needs the Workers Paid plan and costs about $${(((schedule.imageNeuronsPerDay - FREE_NEURONS) / 1000) * 0.011).toFixed(2)} a day.`
                : '. Every post gets its own cover first; pictures inside the article come from the library when one fits.'}
            </p>
          </div>

          <div className="flex items-center gap-3 mt-4">
            <button type="button" onClick={saveSchedule} disabled={savingSched || !loaded.schedule} className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-xl">
              {savingSched ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save schedule
            </button>
            {schedMsg && <span className="text-xs text-slate-500">{schedMsg}</span>}
          </div>
          <p className="text-[11px] text-slate-400 mt-3">
            Last batch started: {schedule.lastRunAt ? new Date(schedule.lastRunAt).toLocaleString() : 'never'}
            {schedule.pending > 0 ? ` (${schedule.pending} of its drafts still to write)` : ''}. Batches and pictures are driven by the
            <code className="font-mono"> workers/blog-cron</code> Worker, which calls <code className="font-mono">/api/cron/blog</code> hourly
            with the <code className="font-mono">CRON_SECRET</code>.
          </p>
        </div>
      )}

      {/* Write now */}
      <div className={card}>
        <div className="flex items-center gap-2 mb-1">
          <Play className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          <h3 className="font-bold text-slate-900">Write now</h3>
        </div>
        <p className="text-sm text-slate-500 mb-3">
          Write articles from the queued backlog right away, whatever the schedule says. Each costs roughly $0.08 of AI credit. Keep this tab open.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="number"
            min={1}
            max={20}
            value={runQty}
            onChange={(e) => setRunQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
            disabled={running}
            aria-label="Number of articles"
            className={`w-20 ${input.replace('w-full ', '')}`}
          />
          <button type="button" onClick={runNow} disabled={running} className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm px-4 py-2 rounded-xl">
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Write {runQty === 1 ? '1 article' : `${runQty} articles`}
          </button>
          {running && runQty > 1 && (
            <button type="button" onClick={() => { stopRun.current = true; }} className="text-sm font-semibold text-slate-500 hover:text-slate-800">
              Stop after this one
            </button>
          )}
        </div>
        {runLog.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-slate-600" role="status">
            {runLog.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
