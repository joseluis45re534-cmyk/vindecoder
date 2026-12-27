'use client';

import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  Loader2, FileText, AlertTriangle, Car, Gauge, ShieldCheck, BadgeDollarSign, Gavel, Bell, RefreshCw, CheckCircle2, Download,
  Camera, FlaskConical, ListPlus,
} from 'lucide-react';
import Link from 'next/link';
import { recordFields, missingDetailsNote, damageElsewhereNote, riskScoreNote, riskEstimates, type RecordCounts } from '@/lib/report-format';
import { SUPPORT_EMAIL } from '@/lib/site';
import { reportUrl } from '@/lib/report-frame';
import type { HistoryModel } from '@/lib/history-model';
import type { VehicleHistory } from '@/lib/vehicle-history';
import { OriginalCard } from '@/components/report/OriginalReport';
import OwnReportBoundary from '@/components/report/OwnReportBoundary';
import { SRC } from '@/lib/sources';

type Summary = typeof import('@/components/report/history/HistorySummary').default;

/** A report the page shows full width below its two columns: our own, or the provider's original.
 *  `onFail` turns our own into the original, for when it can't be drawn. */
export type WideReport = { kind: 'own'; m: HistoryModel; Report: ComponentType<{ m: HistoryModel }>; onFail: () => void } | { kind: 'original' };

// ── Mapped report shapes (src/lib/vincheck.ts mapReport; partner example payloads) ──
type Rec = Record<string, unknown>;
interface RiskFactor { key?: string; label?: string; detail?: string; bad?: boolean }
interface RiskProfile {
  tier?: string; score?: number; headline?: string; summary?: string; recommendation?: string; factors?: RiskFactor[];
  /** Model likelihoods, 0–1 (e.g. priorTotalLoss: 0.7) — shown as estimates via riskEstimates(). */
  probabilities?: Record<string, unknown>; confidence?: number;
}
interface TitleSection { brands?: Rec[]; issues?: Rec[]; history?: Rec[]; nmvtis?: unknown }
interface TheftStatus { status?: string; flagged?: boolean }
interface MarketValue { average?: number | null; low?: number | null; high?: number | null; currency?: string }
interface OtherSection { key: string; label: string; records: unknown[] }

interface ReportData {
  vin: string;
  specs?: Rec;
  titleHistory?: TitleSection | null;
  salvageTotalLoss?: Rec[] | null;
  accidents?: Rec[] | null;
  odometer?: Rec[] | null;
  theft?: TheftStatus | null;
  liensLoans?: Rec[] | null;
  auctionSales?: Rec[] | null;
  photos?: string[] | null;
  recalls?: Rec[] | null;
  marketValue?: MarketValue | null;
  titleBrands?: Rec[] | null;
  riskProfile?: RiskProfile | null;
  recordsFound?: RecordCounts | null;
  testMode?: boolean;
  otherSections?: OtherSection[] | null;
  addedAuctionRecords?: number;
  photoUrl?: string;
  brandImageUrl?: string;
  sectionCount?: number;
  dataPointCount?: number;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const asArr = (v: unknown): Rec[] => (Array.isArray(v) ? (v as Rec[]) : []);
const s = (v: unknown): string => (v == null ? '' : String(v));

type Tone = 'alert' | 'clear' | 'info' | 'muted' | 'warn';
const iconTone: Record<Tone, string> = {
  alert: 'text-rose-600 bg-rose-50',
  clear: 'text-emerald-600 bg-emerald-50',
  info: 'text-blue-600 bg-blue-50',
  muted: 'text-slate-400 bg-slate-100',
  warn: 'text-amber-600 bg-amber-50',
};
const pillTone: Record<Tone, string> = {
  alert: 'text-rose-700 bg-rose-50',
  clear: 'text-emerald-700 bg-emerald-50',
  info: 'text-blue-700 bg-blue-50',
  muted: 'text-slate-400 bg-slate-100',
  warn: 'text-amber-800 bg-amber-50',
};

// One record → label/value cells (shared with the PDF via recordFields: nested
// fields flattened, links clickable, long text such as a brand definition full width).
function RecordRow({ rec }: { rec: unknown }) {
  const fields = recordFields(rec);
  if (!fields.length) return null;
  return (
    <div className="rounded-xl bg-white border border-slate-100 px-3.5 py-2.5">
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5">
        {fields.map((f, i) => (
          <div key={`${f.label}-${i}`} className={`min-w-0 ${f.long ? 'col-span-full' : ''}`}>
            <dt className="text-[10px] text-slate-400 uppercase tracking-wide truncate" title={f.label}>{f.label}</dt>
            <dd className="text-[12px] text-slate-800 font-medium break-words">
              {f.href ? (
                <a href={f.href} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline">
                  Open link
                </a>
              ) : (
                f.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// Every photo on file, each opening full size. A photo whose link is dead is
// removed instead of showing a broken image.
function PhotoGallery({ photos }: { photos: string[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const ok = photos.filter((p) => !failed.includes(p));
  if (!ok.length) return null;
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-2.5">
        <Camera className="w-4 h-4 text-slate-400" aria-hidden="true" />
        <p className="font-bold text-slate-900 text-sm">{plural(ok.length, 'photo')} of this vehicle</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {ok.map((src, i) => (
          <a key={src} href={src} target="_blank" rel="noopener noreferrer nofollow" className="block group" aria-label={`Open photo ${i + 1} full size`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`Vehicle photo ${i + 1}`}
              loading="lazy"
              className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 bg-slate-100 group-hover:brightness-95 transition"
              onError={() => setFailed((f) => (f.includes(src) ? f : [...f, src]))}
            />
          </a>
        ))}
      </div>
    </div>
  );
}

function SectionCard({
  icon: Icon, label, tone, status, children,
}: { icon: typeof FileText; label: string; tone: Tone; status: string; children?: ReactNode }) {
  return (
    <div className="bg-slate-50 rounded-2xl border border-slate-100 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`inline-flex w-9 h-9 rounded-lg items-center justify-center shrink-0 ${iconTone[tone]}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />
          </span>
          <p className="font-bold text-slate-900 text-sm leading-snug">{label}</p>
        </div>
        <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 ${pillTone[tone]}`}>{status}</span>
      </div>
      {children && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
}

function RiskBanner({ rp, note }: { rp: RiskProfile; note?: string | null }) {
  const tier = (rp.tier || '').toLowerCase();
  const grad =
    tier === 'high' || tier === 'severe' ? 'from-rose-500 to-rose-600'
      : tier === 'medium' || tier === 'elevated' || tier === 'moderate' ? 'from-amber-500 to-orange-600'
        : 'from-emerald-500 to-emerald-600';
  const score = typeof rp.score === 'number' ? rp.score : null;
  const est = riskEstimates(rp);
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${grad} text-white p-5 mb-5`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wide font-semibold text-white/80">Risk assessment</p>
          <p className="font-display font-bold text-lg leading-tight mt-0.5">{rp.headline || `${rp.tier || 'Unrated'} risk`}</p>
        </div>
        {score != null && (
          <div className="text-right shrink-0">
            <div className="font-display font-bold text-3xl leading-none">
              {score}<span className="text-base text-white/70">/100</span>
            </div>
            {rp.tier && <div className="text-[11px] text-white/80 uppercase tracking-wide mt-0.5">{rp.tier} risk</div>}
          </div>
        )}
      </div>
      {rp.summary && <p className="text-[13px] text-white/90 mt-3 leading-relaxed">{rp.summary}</p>}
      {Array.isArray(rp.factors) && rp.factors.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-4">
          {rp.factors.map((f, i) => (
            <div key={i} className="flex items-start gap-2 bg-white/10 rounded-lg px-2.5 py-1.5">
              <span className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${f.bad ? 'bg-rose-200' : 'bg-emerald-200'}`} />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold leading-tight">{f.label}</p>
                {f.detail && <p className="text-[11px] text-white/80 leading-tight mt-0.5">{f.detail}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
      {est && (
        <div className="mt-4">
          <p className="text-[11px] uppercase tracking-wide font-semibold text-white/80">Estimated likelihood</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-1.5">
            {est.rows.map((r) => (
              <div key={r.label} className="bg-white/10 rounded-lg px-2.5 py-1.5">
                <p className="font-display font-bold text-base leading-none">{r.value}</p>
                <p className="text-[11px] text-white/80 leading-tight mt-1">{r.label}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-white/85 leading-relaxed mt-2">{est.note}</p>
        </div>
      )}
      {note && <p className="text-[11px] text-white/85 leading-relaxed mt-3">{note}</p>}
    </div>
  );
}

/** Status for a section the test key never sends (it has no count either), so a
 *  test report can't say "none found" for it. */
const TEST_NO_SECTION = 'Not in test data';

function fmtMoney(n: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
}

export default function UnlockedReport({
  vin,
  sessionId,
  owned = false,
  onWide,
  onUnpaid,
  onNotUsed,
}: {
  vin: string;
  sessionId?: string;
  /** The signed-in account has unlocked it, so "not paid" can only mean that the sign-in has ended. */
  owned?: boolean;
  /** Called with a report that is shown full width. This card is then its summary. Keep it stable. */
  onWide?: (report: WideReport) => void;
  /** Called when our server finds no payment for this report. Keep it stable (useCallback): a new
   *  function loads the report again. */
  onUnpaid?: () => void;
  /** Called when no report can be made, so this vehicle didn't use one up: `left` can be used for others. Keep it stable. */
  onNotUsed?: (left: number) => void;
}) {
  const [report, setReport] = useState<ReportData | null>(null);
  const [own, setOwn] = useState<{ m: HistoryModel; Summary: Summary } | null>(null);
  const history = useRef<VehicleHistory | null>(null); // the data of our own report
  const [originalId, setOriginalId] = useState(''); // the number of the provider's original
  const [slow, setSlow] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'retry' | 'error' | 'notfound' | 'signin'>('loading');
  const [msg, setMsg] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [dlError, setDlError] = useState('');

  const downloadPdf = useCallback(async () => {
    setDownloading(true);
    setDlError('');
    let why = 'Could not get the PDF. Please reload this page and try again.';
    try {
      const ours = `carvinlookup-${vin.toUpperCase()}.pdf`;
      // This page can draw our PDF itself, so it waits 30 seconds at most for the server's answer to begin.
      const ctrl = new AbortController();
      const late = history.current ? setTimeout(() => ctrl.abort(), 30_000) : undefined;
      const res = await fetch(reportUrl('pdf', vin, sessionId), { signal: ctrl.signal }).catch(() => null);
      clearTimeout(late);
      let name = /filename="([^"]+)"/.exec(res?.headers.get('content-disposition') ?? '')?.[1] ?? `vehicle-history-report-${vin}.pdf`;
      let pdf = res?.ok && res.headers.get('content-type')?.includes('pdf') ? await res.blob().catch(() => null) : null;
      // `typeof window` keeps the drawing code out of our server's copy of this page.
      if (typeof window !== 'undefined' && history.current && !(pdf && name === ours)) {
        // Cloudflare ends a request that computes for too long, as drawing our PDF can. This page has all the
        // report's data, so the browser draws the same PDF.
        try {
          const { drawOwnReportPdf } = await import('@/lib/own-report-pdf');
          pdf = new Blob([(await drawOwnReportPdf(history.current)) as BlobPart], { type: 'application/pdf' });
          name = ours;
        } catch (err) {
          console.error('[report] our own PDF failed:', err);
          if (own) pdf = null; // the provider's PDF belongs only to the provider's page
        }
      }
      if (!pdf) {
        why = ((await res?.json().catch(() => null)) as { error?: string } | null)?.error || why;
        throw new Error(why);
      }
      const url = URL.createObjectURL(pdf);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000); // Safari can still be reading the file after the click
    } catch {
      setDlError(why);
    } finally {
      setDownloading(false);
    }
  }, [vin, sessionId, own]);

  /** The provider's original instead of our own design: this card and the report below it change together. */
  const toOriginal = useCallback((reportId: string) => {
    setOwn(null);
    setOriginalId(reportId);
    setState('ready');
    onWide?.({ kind: 'original' });
  }, [onWide]);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vin, sessionId }),
      });
      const d = (await res.json()) as {
        report?: ReportData;
        history?: VehicleHistory;
        original?: boolean;
        reportId?: string;
        error?: string;
        retryable?: boolean;
        notFound?: boolean;
        left?: number | null;
      };
      if (res.ok && d.history) {
        // For buyers only: most visitors of this page look at the free preview. All of it is here before
        // the page changes, and a file that doesn't arrive can be asked for again with "Retry".
        const [{ historyModel }, { default: Summary }, { default: Report }] = await Promise.all([
          import('@/lib/history-model'), import('@/components/report/history/HistorySummary'), import('@/components/report/history/HistoryReport'),
        ]);
        const { reportId } = d.history;
        history.current = d.history;
        try {
          const m = historyModel(d.history);
          setOwn({ m, Summary });
          setState('ready');
          onWide?.({ kind: 'own', m, Report, onFail: () => toOriginal(reportId) });
        } catch (err) {
          console.error('[report] our own report failed, showing the original:', err);
          toOriginal(reportId);
        }
      } else if (res.ok && d.original && d.reportId) {
        toOriginal(d.reportId);
      } else if (res.ok && d.report) {
        setReport(d.report);
        setState('ready');
      } else if (res.status === 404 || d.notFound) {
        setMsg(d.error || 'No records found for this VIN.');
        setState('notfound');
        if (typeof d.left === 'number') onNotUsed?.(d.left);
      } else if (d.retryable) {
        setMsg(d.error || "We're preparing your report…");
        setState('retry');
      } else if (res.status === 402 && owned) {
        setState('signin');
      } else {
        setMsg(d.error || 'Could not load your report.');
        setState('error');
        if (res.status === 402) onUnpaid?.();
      }
    } catch {
      setMsg('Network error. If “Retry” doesn’t help, reload this page.');
      setState('error');
    }
  }, [vin, sessionId, owned, onWide, onUnpaid, onNotUsed, toOriginal]);

  useEffect(() => {
    load();
  }, [load]);

  // A new report is made while the customer waits; say so when it takes a while.
  useEffect(() => {
    if (state !== 'loading') return;
    const t = setTimeout(() => setSlow(true), 6000);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [state]);

  if (state === 'loading') {
    return (
      <div key="loading" className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7">
        <div className="flex items-center gap-2 text-slate-600" role="status">
          <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" /> Loading your full report…
        </div>
        {slow && <p className="text-sm text-slate-500 mt-2">A new report can take up to a minute. Please keep this page open.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (state === 'retry' || state === 'error') {
    return (
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-7 text-center">
        <div role="alert">
          <p className="font-bold text-slate-900">{state === 'retry' ? 'Preparing your report' : 'Something went wrong'}</p>
          <p className="text-sm text-slate-600 mt-1">{msg}</p>
          {state === 'error' && !msg.includes(SUPPORT_EMAIL) && (
            <p className="text-sm text-slate-600 mt-1">
              If this keeps happening, email <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary underline">{SUPPORT_EMAIL}</a> with the VIN.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={load}
          className="mt-4 inline-flex items-center gap-2 bg-primary text-white font-semibold text-sm px-4 py-2 rounded-xl hover:brightness-110"
        >
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    );
  }

  if (state === 'signin') {
    return (
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-7 text-center" role="alert">
        <p className="font-bold text-slate-900">Please sign in again</p>
        <p className="text-sm text-slate-600 mt-1">You were signed out. Sign in with the email you paid with to open this report.</p>
        <Link href={`/login?next=${encodeURIComponent(`/report/${vin}`)}`} className="mt-4 inline-flex items-center bg-primary text-white font-semibold text-sm px-4 py-2 rounded-xl hover:brightness-110">Sign in</Link>
      </div>
    );
  }

  if (state === 'notfound') {
    return (
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-7 text-center text-slate-600" role="alert">
        {msg}
      </div>
    );
  }

  if (own) {
    return (
      <OwnReportBoundary onFail={() => toOriginal(own.m.h.reportId)}>
        <own.Summary m={own.m} onDownload={downloadPdf} downloading={downloading} downloadError={dlError} />
      </OwnReportBoundary>
    );
  }
  if (originalId) {
    return (
      <OriginalCard
        vin={vin}
        sessionId={sessionId}
        reportId={originalId}
        onDownload={downloadPdf}
        downloading={downloading}
        downloadError={dlError}
      />
    );
  }

  // Derived, typed views of the mapped VinCheck report for rendering.
  const title = (report?.titleHistory ?? null) as TitleSection | null;
  const brands = asArr(report?.titleBrands ?? title?.brands);
  const titleTimeline = asArr(title?.history);
  const titleIssues = asArr(title?.issues);
  const salvage = asArr(report?.salvageTotalLoss);
  const accidents = asArr(report?.accidents);
  const odometer = asArr(report?.odometer);
  const liens = asArr(report?.liensLoans);
  const auctions = asArr(report?.auctionSales);
  const recalls = asArr(report?.recalls);
  const theft = (report?.theft ?? null) as TheftStatus | null;
  const photos = Array.isArray(report?.photos) ? (report?.photos as string[]) : [];
  const mv = (report?.marketValue ?? null) as MarketValue | null;
  const latestOdo = odometer.find((o) => /latest/i.test(s(o.date))) || odometer[0];
  const latestMileage = latestOdo ? s(latestOdo.mileage) : '';
  const testMode = report?.testMode === true;
  const rf = report?.recordsFound ?? null;
  const others = Array.isArray(report?.otherSections) ? report.otherSections : [];

  // A category the provider counted but sent no records for is never shown as
  // clean: the card says how many were counted and why they're missing.
  const counted = (n: number | undefined, one: string, many: string) =>
    n && n > 0 ? { status: `${n.toLocaleString('en-US')} counted`, note: missingDetailsNote(n, one, many, testMode, SUPPORT_EMAIL) } : null;
  const titleGap = !brands.length && !titleTimeline.length ? counted(rf?.titleRecords, 'title record', 'title records') : null;
  const accidentGap = !accidents.length ? counted(rf?.accidentOrDamage, 'accident/damage record', 'accident/damage records') : null;
  const odometerGap = !odometer.length ? counted(rf?.odometerReadings, 'odometer reading', 'odometer readings') : null;
  const auctionGap = !auctions.length ? counted(rf?.auctionRecords, 'auction record', 'auction records') : null;
  const recallGap = !recalls.length ? counted(rf?.recalls, 'recall', 'recalls') : null;
  const photoGap = !photos.length ? counted(rf?.photos, 'photo', 'photos') : null;
  const gapNote = (g: { note: string } | null) => (g ? <p className="text-[12px] text-amber-800 leading-relaxed">{g.note}</p> : null);
  // No accident records beside a salvage brand, salvage records or a damaged auction
  // lot must not read as a clean history: point to where the damage is recorded.
  const damageNote = !accidents.length ? damageElsewhereNote({ brands, salvage, auctions }) : null;

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h3 className="font-display font-bold text-slate-900">Your full report</h3>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={downloading ? undefined : downloadPdf}
            aria-disabled={downloading}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold text-white bg-primary px-3 py-1.5 rounded-full hover:brightness-110 active:scale-[0.98] aria-disabled:opacity-60 transition"
          >
            {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Download className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{downloading ? 'Preparing…' : 'Download PDF'}</span>
          </button>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> Unlocked
          </span>
        </div>
      </div>
      {dlError && <p className="text-xs text-red-600 mb-4 -mt-2" role="alert">{dlError}</p>}

      {/* Test-key report: sample data, counts but no records. Say so plainly. */}
      {testMode && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 mb-5" role="note">
          <FlaskConical className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-[13px] text-amber-900 leading-relaxed">
            <span className="font-bold">Test report.</span> Made with the data provider&apos;s test key, which sends sample
            data: the vehicle details and figures may not match this VIN, and records are counted but not listed. A report
            made with the live key lists the records themselves.
          </p>
        </div>
      )}

      {/* Overall risk assessment (VinCheck riskProfile). */}
      {report?.riskProfile && <RiskBanner rp={report.riskProfile} note={riskScoreNote(report.addedAuctionRecords)} />}

      {/* Every real photo of this VIN (auction gallery, report photos, retail photo). */}
      <PhotoGallery photos={photos} />
      {photoGap && <div className="mb-5 rounded-2xl border border-amber-100 bg-amber-50/60 px-4 py-3">{gapNote(photoGap)}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Title & brand history */}
        <SectionCard
          icon={FileText}
          label="Title & brand history"
          tone={brands.length ? 'alert' : titleTimeline.length ? 'clear' : titleGap ? 'warn' : 'muted'}
          status={brands.length ? plural(brands.length, 'brand') : titleTimeline.length ? 'No brands' : titleGap ? titleGap.status : 'No records'}
        >
          {brands.map((b, i) => <RecordRow key={`b${i}`} rec={b} />)}
          {titleTimeline.length > 0 && (
            <>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide pt-1">Title timeline</p>
              {titleTimeline.map((t, i) => <RecordRow key={`t${i}`} rec={t} />)}
            </>
          )}
          {titleIssues.length > 0 && (
            <>
              <p className="text-[10px] text-slate-400 uppercase tracking-wide pt-1">What the brand means</p>
              {titleIssues.map((t, i) => <RecordRow key={`i${i}`} rec={t} />)}
            </>
          )}
          {gapNote(titleGap)}
        </SectionCard>

        {/* Salvage / total loss */}
        <SectionCard
          icon={AlertTriangle}
          label="Salvage / total loss"
          tone={salvage.length ? 'alert' : testMode ? 'muted' : 'clear'}
          status={salvage.length ? plural(salvage.length, 'record') : testMode ? TEST_NO_SECTION : 'None reported'}
        >
          {salvage.map((rec, i) => <RecordRow key={i} rec={rec} />)}
        </SectionCard>

        {/* Accident history */}
        <SectionCard
          icon={Car}
          label="Accident history"
          tone={accidents.length ? 'alert' : accidentGap || damageNote ? 'warn' : 'clear'}
          status={accidents.length ? plural(accidents.length, 'record') : accidentGap ? accidentGap.status : damageNote ? 'None listed' : 'No accidents reported'}
        >
          {accidents.map((rec, i) => <RecordRow key={i} rec={rec} />)}
          {gapNote(accidentGap)}
          {damageNote && <p className="text-[12px] text-amber-800 leading-relaxed">{damageNote}</p>}
        </SectionCard>

        {/* Odometer readings */}
        <SectionCard
          icon={Gauge}
          label="Odometer readings"
          tone={odometer.length ? 'info' : odometerGap ? 'warn' : 'muted'}
          status={latestMileage ? `${latestMileage} mi` : odometer.length ? plural(odometer.length, 'reading') : odometerGap ? odometerGap.status : 'No readings'}
        >
          {odometer.map((rec, i) => <RecordRow key={i} rec={rec} />)}
          {gapNote(odometerGap)}
        </SectionCard>

        {/* Theft records */}
        <SectionCard
          icon={ShieldCheck}
          label="Theft records"
          tone={theft ? (theft.flagged ? 'alert' : 'clear') : 'muted'}
          status={theft ? (theft.flagged ? 'Record found' : 'None found') : 'Not available'}
        >
          {theft?.status && <p className="text-[12px] text-slate-600">{theft.status}</p>}
        </SectionCard>

        {/* Liens & loans */}
        <SectionCard
          icon={BadgeDollarSign}
          label="Liens & loans"
          tone={liens.length ? 'alert' : testMode ? 'muted' : 'clear'}
          status={liens.length ? plural(liens.length, 'record') : testMode ? TEST_NO_SECTION : 'None found'}
        >
          {liens.map((rec, i) => <RecordRow key={i} rec={rec} />)}
        </SectionCard>

        {/* Auction & sale history */}
        <SectionCard
          icon={Gavel}
          label="Auction & sale history"
          tone={auctions.length ? 'info' : auctionGap ? 'warn' : 'muted'}
          status={auctions.length ? plural(auctions.length, 'record') : auctionGap ? auctionGap.status : 'No sales on record'}
        >
          {auctions.map((rec, i) => <RecordRow key={i} rec={rec} />)}
          {gapNote(auctionGap)}
        </SectionCard>

        {/* Safety recalls (NHTSA campaigns for this vehicle; "open" is confirmed per VIN at nhtsa.gov) */}
        <SectionCard
          icon={Bell}
          label="Safety recalls"
          tone={recalls.length ? 'alert' : recallGap ? 'warn' : 'clear'}
          status={recalls.length ? plural(recalls.length, 'recall') : recallGap ? recallGap.status : 'No recalls reported'}
        >
          {recalls.map((rec, i) => <RecordRow key={i} rec={rec} />)}
          {gapNote(recallGap)}
          <p className="text-[11px] text-slate-500">
            {recalls.length > 0 ? 'Check whether a recall is still open for this VIN' : 'Confirm open recalls for this VIN'}, free, at{' '}
            <a href={SRC.nhtsaRecalls.href} target="_blank" rel="noopener noreferrer" className="underline">nhtsa.gov/recalls</a>.
          </p>
        </SectionCard>

        {/* Estimated market value (when VinCheck returns valuation data) */}
        {mv && (typeof mv.average === 'number' || (typeof mv.low === 'number' && typeof mv.high === 'number')) && (
          <SectionCard
            icon={BadgeDollarSign}
            label="Estimated market value"
            tone="info"
            status={typeof mv.average === 'number' ? fmtMoney(mv.average, mv.currency) : 'Range'}
          >
            {typeof mv.low === 'number' && typeof mv.high === 'number' && (
              <p className="text-[12px] text-slate-600">
                Range {fmtMoney(mv.low, mv.currency)} – {fmtMoney(mv.high, mv.currency)}
              </p>
            )}
          </SectionCard>
        )}
      </div>

      {/* Everything else the provider sent that has no card of its own. */}
      {others.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 mt-3.5">
          {others.map((sec) => (
            <SectionCard key={sec.key} icon={ListPlus} label={sec.label} tone="info" status={plural(sec.records.length, 'record')}>
              {sec.records.map((rec, i) => <RecordRow key={i} rec={rec} />)}
            </SectionCard>
          ))}
        </div>
      )}
    </div>
  );
}
