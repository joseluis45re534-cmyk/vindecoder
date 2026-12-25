'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  Loader2, Lock, ShieldCheck, AlertTriangle, Gauge, FileText,
  Camera, Gavel, BadgeDollarSign, Bell, Users, Car, CheckCircle2, Clock, RotateCcw, Mail, FlaskConical,
} from 'lucide-react';
import { TRIAL_PLAN, formatPrice, reportPriceLine, PER_VEHICLE_NOTE } from '@/lib/pricing';
import { gaEvent, orderNumber, reportItem, track } from '@/lib/track';
import { forgetPayment, isEmail, saveEmail, savedEmail, savedPayment, savePayment, type Payment } from '@/lib/visitor';
import { SUPPORT_EMAIL } from '@/lib/site';
import type { SampleReport } from '@/lib/sample-reports';
import PriceCountUp from '@/components/checkout/PriceCountUp';
import TrialCheckout from '@/components/checkout/TrialCheckout';
import SuccessCheck from '@/components/checkout/SuccessCheck';
import ManageSubscriptionButton from '@/components/checkout/ManageSubscriptionButton';
import SaveReportForm from '@/components/checkout/SaveReportForm';
import UnlockedReport from '@/components/report/UnlockedReport';
import { ClearvinFrame } from '@/components/report/ClearvinReport';

interface Preview {
  make: string;
  model: string;
  year: number;
  vin: string;
  country?: string;
  engine?: string;
  bodyType?: string;
  trim?: string;
  drivetrain?: string;
  transmission?: string;
  fuelType?: string;
  /** Set when the preview came from ClearVin. */
  provider?: 'clearvin';
  /** Original sticker price (ClearVin preview). */
  msrp?: string;
  photoUrl?: string;
  /** Real auction gallery (VinCheck preview `images[]`). */
  images?: string[];
  brandImageUrl?: string;
  /** VinCheck record counts for the paywall teaser (free preview). */
  recordsFound?: {
    titleRecords: number;
    accidentOrDamage: number;
    odometerReadings: number;
    auctionRecords: number;
    recalls: number;
    photos: number;
  };
  /** VinCheck estimated market value (free preview) — shown above the paywall. */
  marketValue?: {
    average?: number | null;
    low?: number | null;
    high?: number | null;
    currency?: string;
  } | null;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const TRIAL_FEE = TRIAL_PLAN.trialFeeCents ?? 100;
const TRIAL_MONTHLY = TRIAL_PLAN.recurringCents ?? 2900;
const TRIAL_DAYS = TRIAL_PLAN.trialDays ?? 3;

// Data-point categories revealed in the full report (locked in the preview).
const CHECKS = [
  { icon: FileText, label: 'Title & brand history', hint: 'Clean · salvage · rebuilt · junk', color: 'text-blue-600 bg-blue-50' },
  { icon: AlertTriangle, label: 'Salvage / total loss', hint: 'Insurance write-offs', color: 'text-amber-600 bg-amber-50' },
  { icon: Car, label: 'Accident history', hint: 'Reported damage events', color: 'text-rose-600 bg-rose-50' },
  { icon: Gauge, label: 'Odometer readings', hint: 'Reported readings by date', color: 'text-blue-600 bg-blue-50' },
  { icon: ShieldCheck, label: 'Theft check', hint: 'Theft-risk flag', color: 'text-emerald-600 bg-emerald-50' },
  { icon: BadgeDollarSign, label: 'Liens & loans', hint: 'Open financial claims', color: 'text-violet-600 bg-violet-50' },
  { icon: Gavel, label: 'Auction & sale history', hint: 'Past listings & sales', color: 'text-sky-600 bg-sky-50' },
  { icon: Camera, label: 'Vehicle photos', hint: 'Historical condition photos', color: 'text-fuchsia-600 bg-fuchsia-50' },
  { icon: Bell, label: 'Safety recalls', hint: 'NHTSA recall data', color: 'text-orange-600 bg-orange-50' },
];

// Illustrative example values shown on SAMPLE report pages only — curated static
// content from sample-reports.ts, never a live API call. Mirrors the section
// labels above so the sample page demonstrates exactly what a real report covers.
function sampleSectionRows(sample: SampleReport): { label: string; value: string; icon: typeof FileText }[] {
  const s = sample.sections;
  return [
    { icon: FileText, label: 'Title & brand history', value: s.titleBrand },
    { icon: Car, label: 'Accident history', value: s.accidents },
    { icon: Gauge, label: 'Odometer readings', value: s.odometer },
    { icon: ShieldCheck, label: 'Theft check', value: s.theft },
    { icon: BadgeDollarSign, label: 'Liens & loans', value: s.liens },
    { icon: Gavel, label: 'Auction & sale history', value: s.auction },
    { icon: Bell, label: 'Open recalls', value: s.recalls },
  ];
}

/** On a phone the checkout is far down the page, and this bar leads there. It goes once the checkout
 *  is on the screen, where it would lie over the real pay button, and stays away below it. */
function PayBar() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const order = document.getElementById('order');
    if (!order) return;
    const watch = new IntersectionObserver(
      (seen) => {
        const { isIntersecting, boundingClientRect } = seen[seen.length - 1];
        setShow(!isIntersecting && boundingClientRect.top > 0);
      },
      { rootMargin: '0px 0px -33% 0px' }, // a card that only peeks in at the bottom isn't there yet
    );
    watch.observe(order);
    return () => watch.disconnect();
  }, []);
  if (!show) return null;
  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-4 py-3 flex items-center justify-between gap-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
      <div>
        <p className="text-xs text-slate-400 leading-none">{formatPrice(TRIAL_FEE)} today</p>
        <p className="text-sm font-extrabold text-slate-900 leading-tight">then {formatPrice(TRIAL_MONTHLY)}/mo per vehicle</p>
      </div>
      <a
        href="#order"
        className="flex-1 max-w-[60%] bg-accent hover:brightness-110 active:scale-[0.98] text-white font-bold text-center px-5 py-3 rounded-full shadow-md shadow-accent/25 transition-all"
      >
        Unlock full report
      </a>
    </div>
  );
}

export default function ReportView({
  id,
  sample,
  initialEmail,
  owned = false,
  children,
}: {
  id: string;
  sample?: SampleReport;
  initialEmail?: string;
  /** The signed-in account has already unlocked this vehicle (checked on the server). */
  owned?: boolean;
  /** Server-rendered extra content for a sample page, shown under its example data. */
  children?: ReactNode;
}) {
  const search = useSearchParams();
  const justPaid = search.get('paid') === '1'; // back from Stripe's payment page
  const returned = justPaid ? search.get('session_id') : null;
  // The payment that opens this report in this browser: the one just made, or an earlier one
  // made without an account. Undefined until we have looked.
  const [payment, setPayment] = useState<Payment | null>();
  const [unpaid, setUnpaid] = useState(false); // our server knows of no such payment
  const paid = owned || (!unpaid && (justPaid || Boolean(payment))); // show the report, not the checkout
  const sessionId = search.get('session_id') || payment?.session;
  // The signed-in account bought it, so its subscription is there too.
  const mine = owned || (Boolean(initialEmail) && payment?.email === initialEmail?.toLowerCase());

  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const photoY = useTransform(scrollY, [0, 500], [0, -28]);

  // Sample pages render from curated static data — no fetch, no loading state.
  const initialData: Preview | null = sample
    ? {
        make: sample.make,
        model: sample.model,
        year: sample.year,
        vin: sample.vin,
        country: sample.country,
        engine: sample.engine,
        bodyType: sample.bodyType,
        drivetrain: sample.drivetrain,
        transmission: sample.transmission,
        photoUrl: sample.img,
      }
    : null;

  const [data, setData] = useState<Preview | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);
  const [brandFailed, setBrandFailed] = useState(false);
  const [isClearvin, setIsClearvin] = useState(false); // the bought report is ClearVin's own page

  // Email gate: capture an email before revealing the free preview. Samples, unlocked
  // reports, and signed-in users (we already have their
  // account email) skip it. Returning visitors who already gave their email
  // skip it too.
  const [gatePassed, setGatePassed] = useState<boolean>(Boolean(sample) || paid || Boolean(initialEmail));
  const [leadEmail, setLeadEmail] = useState('');
  const [emailErr, setEmailErr] = useState('');

  // Keep a payment the moment the buyer is back: the report itself can take a minute, and a tab
  // closed in the meantime must not lead to paying twice.
  useEffect(() => {
    if (sample) return;
    const known = returned ? savePayment(id, returned) : savedPayment(id);
    setPayment(known ?? null);
    if (known || savedEmail()) setGatePassed(true);
  }, [sample, id, returned]);

  const onUnpaid = useCallback(() => {
    // The address had a wrong payment, but this browser made one itself: that opens the report.
    if (forgetPayment(id, sessionId ?? '')) return window.location.replace(`/report/${id}`);
    setPayment(null);
    setUnpaid(true);
  }, [id, sessionId]);

  const submitLead = (e: React.FormEvent) => {
    e.preventDefault();
    const v = leadEmail.trim();
    if (!isEmail(v)) {
      setEmailErr('Please enter a valid email address.');
      return;
    }
    setEmailErr('');
    saveEmail(v);
    gaEvent('generate_lead'); // funnel: an email for a free preview (the email itself stays here)
    setGatePassed(true); // triggers the preview fetch below
  };

  const looked = payment !== undefined;
  // The VIN whose preview is on the page. A payment we don't know must not load it again: the
  // warning would give way to a spinner, and the visitor would lose one of their hourly lookups.
  const shown = useRef('');
  useEffect(() => {
    if (sample || !gatePassed || !looked || shown.current === id) return; // wait for the email gate (non-sample)
    setLoading(true);
    track('vin_search', { vin: id }); // funnel: a VIN was looked up
    // A bought report has its own payment check (UnlockedReport) and doesn't need the
    // preview. So a preview that fails (hourly limit, provider outage, a VIN the current
    // provider doesn't know) must never hide it: the page just shows the VIN alone.
    const fail = (message: string, badVin = false) => {
      if (paid && !badVin) setData({ vin: id, year: 0, make: '', model: '' });
      else setError(message);
    };
    const run = async () => {
      // Prefer the signed-in account email; fall back to the gate-captured lead.
      const email = initialEmail || savedEmail() || undefined;
      try {
        // Free, pre-payment preview — VinCheck via /api/preview. Email is logged
        // as a lead (admin VIN activity) alongside the VIN.
        const res = await fetch('/api/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vin: id, email }),
        });
        const result = (await res.json()) as {
          success?: boolean;
          specs?: {
            vin?: string; year?: string; make?: string; model?: string; trim?: string;
            bodyStyle?: string; drivetrain?: string; engine?: string; transmission?: string; country?: string;
            fuelType?: string; provider?: 'clearvin'; msrp?: string; photoUrl?: string; images?: string[]; brandImageUrl?: string;
            recordsFound?: {
              titleRecords: number; accidentOrDamage: number; odometerReadings: number;
              auctionRecords: number; recalls: number; photos: number;
            };
            marketValue?: { average?: number | null; low?: number | null; high?: number | null; currency?: string } | null;
          };
          error?: string;
          notFound?: boolean;
        };
        if (result.success && result.specs) {
          const s = result.specs;
          shown.current = id;
          // Funnel: the free preview was shown (not when reopening a bought report).
          if (!paid) gaEvent('view_item', { currency: 'USD', value: TRIAL_FEE / 100, items: reportItem(TRIAL_FEE / 100) });
          setData({
            make: s.make || '',
            model: s.model || '',
            year: Number(s.year) || 0,
            vin: s.vin || id,
            country: s.country,
            engine: s.engine,
            bodyType: s.bodyStyle,
            trim: s.trim,
            drivetrain: s.drivetrain,
            transmission: s.transmission,
            fuelType: s.fuelType,
            provider: s.provider,
            msrp: s.msrp,
            // Verified exact-VIN photo from the key-free retail CDN when one exists,
            // else undefined → GoodCar make emblem → neutral placeholder.
            photoUrl: s.photoUrl,
            images: s.images,
            brandImageUrl: s.brandImageUrl,
            recordsFound: s.recordsFound,
            marketValue: s.marketValue,
          });
        } else {
          // notFound → block checkout (the error branch renders and no report/CTA shows).
          fail(result.error || 'Failed to load report', res.status === 400);
        }
      } catch {
        fail('Failed to load report');
      } finally {
        setLoading(false);
      }
    };
    if (id) run();
  }, [id, sample, paid, gatePassed, looked, initialEmail]);

  // Funnel: one `purchase` when the buyer lands back from Stripe's payment page. Stripe
  // sends buyers here only after a completed payment, with the Checkout session id, so a
  // bare ?paid=1 counts nothing. Google gets orderNumber() (the session id scrambled), so a
  // second count of the same purchase is a duplicate, and this browser remembers it sent
  // one. value/currency/items fill Google's purchase event for Google Ads conversions.
  const purchaseTracked = useRef(false);
  useEffect(() => {
    if (!justPaid || sample || purchaseTracked.current || !sessionId?.startsWith('cs_')) return;
    purchaseTracked.current = true;
    void orderNumber(sessionId).then((transaction_id) => {
      const sent = transaction_id ? `cvl_purchase_${transaction_id}` : '';
      try {
        if (sent && localStorage.getItem(sent)) return;
      } catch { /* site data blocked: send it anyway */ }
      const value = TRIAL_FEE / 100;
      track('purchase', { vin: id, value, currency: 'USD', ...(transaction_id && { transaction_id }), items: reportItem(value) });
      try {
        if (sent) localStorage.setItem(sent, '1');
      } catch { /* ignore */ }
    });
  }, [justPaid, sample, id, sessionId]);

  // ── EMAIL GATE ── show the free preview only after an email is provided.
  if (!sample && !paid && !gatePassed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-16">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <span className="inline-flex w-14 h-14 rounded-2xl bg-primary/10 text-primary items-center justify-center mb-4">
              <ShieldCheck className="w-7 h-7" aria-hidden="true" />
            </span>
            <h1 className="font-display text-2xl font-bold text-slate-900">Get your free vehicle preview</h1>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              Enter your email to see the vehicle history preview for
              <span className="font-mono text-slate-700"> {id}</span>.
            </p>
          </div>

          <form onSubmit={submitLead} className="bg-white rounded-3xl border border-slate-100 shadow-xl shadow-slate-900/5 p-6 sm:p-7 space-y-4">
            <div>
              <label htmlFor="lead-email" className="block text-xs font-semibold text-slate-600 mb-1.5">Email address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
                <input
                  id="lead-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                />
              </div>
              {emailErr && <p className="text-xs text-red-600 mt-1.5">{emailErr}</p>}
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 bg-primary text-white font-bold py-3 rounded-xl hover:brightness-110 active:scale-[0.99] transition"
            >
              See my free preview
            </button>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              We won&apos;t sell your email address. See our{' '}
              <Link href="/privacy" className="underline hover:text-slate-600">privacy policy</Link>.
            </p>
          </form>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" /> NMVTIS title data</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" /> Free preview</li>
          </ul>
        </div>
      </div>
    );
  }

  if (loading || (!data && !error)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-slate-500 text-sm font-medium">Pulling vehicle records…</p>
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-red-500 font-medium">
        {error || 'Report not found'}
      </div>
    );
  }

  // Empty only on a bought report whose preview failed (see `fail` above).
  const name = [data.year || '', data.make, data.model].filter(Boolean).join(' ');
  const title = name || 'vehicle';
  const cleanEngine = data.engine && data.engine !== 'N/A' && data.engine.length < 28 ? data.engine : null;
  const cleanBody = data.bodyType && data.bodyType !== 'N/A' ? data.bodyType : null;

  // Build the basic-info grid from the fields that decoded cleanly — skip blanks
  // rather than render a wall of "—".
  const specs = [
    { k: 'Year', v: data.year ? String(data.year) : null },
    { k: 'Body', v: cleanBody },
    { k: 'Drivetrain', v: data.drivetrain },
    { k: 'Trim', v: data.trim },
    { k: 'Engine', v: cleanEngine },
    { k: 'Fuel', v: data.fuelType },
    { k: 'Transmission', v: data.transmission },
    { k: 'Country', v: data.country },
    { k: 'Original MSRP', v: data.msrp },
  ].filter((f) => f.v) as { k: string; v: string }[];

  // VinCheck free-preview record counts → the unblurred "we found N records"
  // teaser (mirrors the provider's own preview). These counts ARE safe to show
  // pre-payment; only the underlying detail lives behind the paywall.
  const rf = data.recordsFound;
  // ClearVin counts the kinds of damage named in the auction listings, not accident
  // records, so that count gets its own label and isn't added to the total twice.
  const auctionDamage = data.provider === 'clearvin';
  const totalRecords = rf
    ? rf.titleRecords + (auctionDamage ? 0 : rf.accidentOrDamage) + rf.odometerReadings + rf.auctionRecords + rf.recalls + rf.photos
    : 0;
  // VinCheck's free preview returns a count per category, or `null` when it
  // hasn't computed one pre-payment (mapped to 0). We only surface tiles for
  // categories with a real count (> 0) — never asserting "0 title records" for a
  // VIN whose full report may in fact carry title/odometer history.
  const recordTiles = (rf
    ? [
        { icon: FileText, label: 'Title records', count: rf.titleRecords, alert: false },
        { icon: AlertTriangle, label: auctionDamage ? 'Damage types at auction' : 'Accident / damage', count: rf.accidentOrDamage, alert: rf.accidentOrDamage > 0 },
        { icon: Gauge, label: 'Odometer readings', count: rf.odometerReadings, alert: false },
        { icon: Gavel, label: 'Auction sales', count: rf.auctionRecords, alert: false },
        { icon: Camera, label: 'Photos on file', count: rf.photos, alert: false },
        { icon: Bell, label: 'Safety recalls', count: rf.recalls, alert: true },
      ]
    : []
  ).filter((t) => t.count > 0) as { icon: typeof FileText; label: string; count: number; alert: boolean }[];
  const mv = data.marketValue;
  const mvAvg = mv && typeof mv.average === 'number' ? mv.average : null;
  const mvLow = mv && typeof mv.low === 'number' ? mv.low : null;
  const mvHigh = mv && typeof mv.high === 'number' ? mv.high : null;
  const mvCurrency = mv?.currency || 'USD';
  const fmtMoney = (n: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: mvCurrency, maximumFractionDigits: 0 }).format(n);

  // Only ever show this exact vehicle's real dealer photo. When none exists, fall
  // back to GoodCar's make emblem (a brand logo, clearly labeled) — never a
  // same-model stand-in or lifestyle stock — then a neutral placeholder. Sample
  // pages are the one deliberate exception (clearly labeled illustrative photo).
  const hasRealPhoto = Boolean(data.photoUrl) && !photoFailed;
  const showBrand = !sample && !hasRealPhoto && Boolean(data.brandImageUrl) && !brandFailed;

  // Section entrance: fade + slide as each card scrolls into view (no-op under
  // prefers-reduced-motion).
  const fadeUp = reduce
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.3, ease: EASE },
      };
  const gridParent = reduce
    ? {}
    : {
        initial: 'hidden' as const,
        whileInView: 'show' as const,
        viewport: { once: true, amount: 0.2 },
        variants: { hidden: {}, show: { transition: { staggerChildren: 0.05 } } },
      };
  const gridChild = reduce
    ? {}
    : {
        variants: {
          hidden: { opacity: 0, y: 14 },
          show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE } },
        },
      };
  const panelIn = reduce
    ? {}
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35, ease: EASE, delay: 0.08 } };

  return (
    <div className="min-h-screen bg-slate-50 pb-28 lg:pb-12">
      {/* Header strip */}
      <div className="bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 px-4 sm:px-6 lg:px-8 pt-10 pb-24">
        <motion.div
          className="max-w-6xl mx-auto text-center"
          {...(reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, ease: EASE } })}
        >
          {sample && !paid ? (
            <span className="inline-flex items-center gap-2 bg-blue-500/15 text-blue-300 text-sm font-semibold px-4 py-1.5 rounded-full ring-1 ring-blue-400/20">
              <FlaskConical className="w-4 h-4" aria-hidden="true" /> Sample report
            </span>
          ) : name && (
            <span className="inline-flex items-center gap-2 bg-emerald-500/15 text-emerald-300 text-sm font-semibold px-4 py-1.5 rounded-full ring-1 ring-emerald-400/20">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> We found your vehicle
            </span>
          )}
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-white mt-5 tracking-tight">
            {sample && !paid ? (
              <>
                Sample <span className="text-blue-300">{title}</span> report
              </>
            ) : (
              <>
                Your <span className="text-blue-300">{title}</span> report is ready
              </>
            )}
          </h1>
          <p className="text-slate-300 mt-3 max-w-xl mx-auto">
            {sample && !paid
              ? 'An illustrative example of what a full CarVinLookup report covers — not a record for a real vehicle.'
              : paid
                ? 'Your full title, salvage, theft, lien, and odometer history is below — built on NMVTIS title data.'
                : 'Unlock the full title, salvage, theft, lien, and odometer history — built on NMVTIS title data.'}
          </p>
        </motion.div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          {/* ===== LEFT: report content ===== */}
          <div className="space-y-6">
            {/* Vehicle hero */}
            <motion.div className="bg-white rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-100 p-6 sm:p-7" {...fadeUp}>
              <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-6">
                {/* Vehicle photo — real auto.dev retail photo when available, else neutral placeholder */}
                <div className="relative w-full h-36 sm:h-full min-h-[140px] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                  {hasRealPhoto ? (
                    <>
                      <motion.img
                        src={data.photoUrl as string}
                        alt={`${title} — vehicle photo`}
                        className="w-full h-full object-cover scale-105"
                        style={{ y: reduce ? 0 : photoY }}
                        onError={() => setPhotoFailed(true)}
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent px-3 pt-6 pb-2 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
                        <span className="text-[10px] text-white font-semibold leading-tight">
                          {sample ? 'Illustrative photo' : 'Photo of this vehicle'}
                        </span>
                      </div>
                    </>
                  ) : showBrand ? (
                    // GoodCar make emblem — a real brand logo from the GoodCar API,
                    // shown when no actual photo of this exact vehicle exists.
                    <div className="w-full h-full flex flex-col items-center justify-center text-center px-4 gap-2 bg-gradient-to-br from-slate-50 to-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={data.brandImageUrl as string}
                        alt={`${data.make} logo`}
                        className="max-h-16 max-w-[70%] object-contain"
                        onError={() => setBrandFailed(true)}
                      />
                      <span className="text-[10px] text-slate-400 font-medium leading-tight">No photo on record · showing make</span>
                    </div>
                  ) : (
                    // Neutral placeholder — no real photo of this exact VIN exists.
                    <div className="w-full h-full flex flex-col items-center justify-center text-center px-3 gap-2 bg-gradient-to-br from-slate-50 to-slate-100">
                      <Car className="w-8 h-8 text-slate-300" aria-hidden="true" />
                      <span className="text-[11px] text-slate-400 font-medium leading-tight">No photo on record for this VIN</span>
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-2xl font-bold text-slate-900 leading-tight">{name || 'Your vehicle'}</h2>
                    {sample && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full uppercase tracking-wide">
                        Sample
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-slate-400 mt-1">VIN {data.vin}</p>
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4 mt-5">
                    {specs.map((f) => (
                      <div key={f.k}>
                        <dt className="text-[11px] text-slate-400 uppercase tracking-wide">{f.k}</dt>
                        <dd className="font-bold text-slate-900 text-sm leading-snug mt-0.5 break-words">{f.v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </motion.div>

            {/* Real auction gallery (VinCheck preview images[]) — Copart/IAAI photos
                of this exact VIN. Only shown when the VIN has auction history. Once
                paid, the full report shows every photo, so this teaser steps aside. */}
            {!sample && !paid && data.images && data.images.length > 1 && (
              <motion.div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-5 sm:p-6" {...fadeUp}>
                <div className="flex items-center gap-2 mb-3">
                  <Camera className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <h3 className="font-display font-bold text-slate-900 text-sm">
                    {data.images.length} photos on file
                  </h3>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {data.images.slice(0, 8).map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={src}
                      src={src}
                      alt={`${title} — photo ${i + 1}`}
                      loading="lazy"
                      className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 bg-slate-100"
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {/* On a phone the payment card comes after the whole report, too far down to be the
                only place that offers to save it. */}
            {paid && !initialEmail && (
              <a
                href="#order"
                className="lg:hidden flex items-center justify-between gap-4 bg-white rounded-2xl border border-slate-100 shadow-sm px-4 py-3.5 text-sm text-slate-600"
              >
                Save this report so you can open it on any device.
                <span className="shrink-0 font-bold text-primary">Save it</span>
              </a>
            )}

            {/* Once paid, the real report replaces the locked teasers. */}
            {paid && <UnlockedReport vin={id} sessionId={sessionId} onClearvin={setIsClearvin} onUnpaid={onUnpaid} />}

            {!paid && sample && (
              /* Sample pages show illustrative example data instead of a locked
                 teaser — this is the point of a sample: real, useful, citable
                 content, clearly not a real vehicle's record. */
              <motion.div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7" {...fadeUp}>
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-display font-bold text-slate-900">Example report data</h3>
                  <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-wider">Illustrative</span>
                </div>
                <motion.div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" {...gridParent}>
                  {sampleSectionRows(sample).map(({ icon: Icon, label, value }) => (
                    <motion.div key={label} className="flex items-start gap-3 bg-slate-50 rounded-2xl border border-slate-100 p-4" {...gridChild}>
                      <span className="inline-flex w-9 h-9 rounded-lg items-center justify-center text-blue-600 bg-blue-50 shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm leading-snug">{label}</p>
                        <p className="text-[12px] text-slate-500 mt-0.5">{value}</p>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
                <p className="text-xs text-slate-400 mt-5 pt-4 border-t border-slate-100">
                  This is a sample report for illustration only — it does not describe a real vehicle. Run your own VIN to
                  get a report for an actual car.
                </p>
              </motion.div>
            )}

            {!paid && sample && children}

            {!paid && !sample && (
              <>
            {/* Findings grid */}
            <motion.div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7" {...fadeUp}>
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-display font-bold text-slate-900">What&apos;s in your report</h3>
                <span className="text-[11px] font-bold text-orange-600 bg-orange-50 px-3 py-1 rounded-full uppercase tracking-wider">9 sections locked</span>
              </div>
              <motion.div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5" {...gridParent}>
                {CHECKS.map(({ icon: Icon, label, hint, color }) => (
                  <motion.div key={label} className="relative bg-slate-50 rounded-2xl border border-slate-100 p-4 hover:border-slate-200 transition-colors" {...gridChild}>
                    <div className="flex items-start justify-between mb-2.5">
                      <span className={`inline-flex w-9 h-9 rounded-lg items-center justify-center ${color}`}>
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <Lock className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
                    </div>
                    <p className="font-bold text-slate-900 text-sm leading-snug">{label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

            {/* VinCheck-style "we found N records" teaser — counts are shown
                UNBLURRED (safe pre-payment); the detail sits behind checkout. */}
            {rf ? (
              <motion.div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7" {...fadeUp}>
                <div className="flex items-start gap-3.5 mb-5">
                  <span className="shrink-0 inline-flex w-11 h-11 rounded-xl items-center justify-center text-primary bg-primary/10">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 leading-tight">
                      {totalRecords > 0
                        ? `We found ${totalRecords} record${totalRecords === 1 ? '' : 's'} for this VIN`
                        : 'Vehicle found — record details unlock with the full report'}
                    </h3>
                    <p className="text-sm text-slate-500 mt-0.5">
                      Record counts aren&apos;t available for every VIN before purchase. Unlock the full report to see every detail.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {recordTiles.map(({ icon: Icon, label, count, alert }) => (
                    <div
                      key={label}
                      className={`rounded-2xl border p-3.5 flex flex-col gap-1 ${
                        alert ? 'border-rose-200 bg-rose-50/60' : 'border-slate-100 bg-slate-50'
                      }`}
                    >
                      <Icon
                        className={`w-4.5 h-4.5 ${alert ? 'text-rose-500' : 'text-slate-400'}`}
                        aria-hidden="true"
                      />
                      <span className={`text-2xl font-bold font-display leading-none ${alert ? 'text-rose-600' : 'text-slate-900'}`}>
                        {count}
                      </span>
                      <span className="text-xs text-slate-500 leading-tight">{label}</span>
                    </div>
                  ))}
                </div>

                {mvAvg !== null && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-slate-900 text-white px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <BadgeDollarSign className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                      <span className="text-sm font-medium text-slate-200">Estimated market value</span>
                    </div>
                    <div className="text-right">
                      <div className="font-display font-bold leading-none">{fmtMoney(mvAvg)}</div>
                      {mvLow !== null && mvHigh !== null && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {fmtMoney(mvLow)}–{fmtMoney(mvHigh)}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <a
                  href="#order"
                  className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Unlock the full history — {totalRecords > 0 ? `${totalRecords} records` : 'every record we find'}
                </a>
              </motion.div>
            ) : (
              /* No record counts available (rare — decode without preview counts).
                 Fall back to the generic frosted teaser. */
              <motion.div className="relative bg-white rounded-3xl shadow-sm border border-slate-100 p-6 sm:p-7 overflow-hidden" {...fadeUp}>
                <h3 className="font-display font-bold text-slate-900 mb-4">Report preview</h3>
                <div className="space-y-3 blur-[5px] select-none pointer-events-none" aria-hidden="true">
                  {([
                    ['Title & brand history', 'Included'],
                    ['Accident & damage', 'Included'],
                    ['Odometer readings', 'Included'],
                    ['Auction & sale history', 'Included'],
                    ['Open recalls', 'Included'],
                    ['Vehicle photos', 'Included'],
                  ] as [string, string][]).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3">
                      <span className="text-sm text-slate-500">{k}</span>
                      <span className="text-sm font-bold text-slate-900">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/40 backdrop-blur-[1px]">
                  <span className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center mb-3 shadow-lg">
                    <Lock className="w-5 h-5 text-white" aria-hidden="true" />
                  </span>
                  <p className="font-bold text-slate-900">Unlock to reveal the full history</p>
                  <p className="text-sm text-slate-500 mt-1">Title, salvage, theft, lien &amp; odometer records</p>
                </div>
              </motion.div>
            )}
              </>
            )}
          </div>

          {/* ===== ClearVin's report page: full width under both columns (on a phone,
              above the payment card) ===== */}
          {paid && isClearvin && (
            <div className="lg:col-span-2 lg:order-last">
              <ClearvinFrame vin={id} sessionId={sessionId} />
            </div>
          )}

          {/* ===== RIGHT: sticky checkout / success card ===== */}
          <motion.aside id="order" className={isClearvin ? undefined : 'lg:sticky lg:top-20'} {...panelIn}>
            {paid ? (
              /* ---- Post-payment success, or a vehicle this account unlocked before ---- */
              <div className="bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-100 overflow-hidden">
                <div className="p-7 flex flex-col items-center text-center">
                  {justPaid ? (
                    <>
                      <SuccessCheck />
                      <h2 className="font-display text-xl font-bold text-slate-900 mt-4">Payment successful</h2>
                      <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                        Your <strong className="text-slate-700">{formatPrice(TRIAL_FEE)}</strong> trial has started. We&apos;re preparing your full report
                        for <span className="font-semibold text-slate-700">{name || 'your vehicle'}</span>.
                      </p>
                      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400 mt-3">
                        <Mail className="w-3.5 h-3.5 text-primary" aria-hidden="true" /> A receipt is on its way to your inbox.
                      </p>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-10 h-10 text-emerald-500" aria-hidden="true" />
                      <h2 className="font-display text-xl font-bold text-slate-900 mt-4">You already unlocked this vehicle</h2>
                      <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                        Your full report for <span className="font-semibold text-slate-700">{name || 'your vehicle'}</span> is on this page, so you don&apos;t need to unlock it again.
                      </p>
                    </>
                  )}
                  <div className="w-full border-t border-slate-100 my-5" />
                  {justPaid && (
                    <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                      After {TRIAL_DAYS} days you&apos;ll be charged {formatPrice(TRIAL_MONTHLY)}/month unless you cancel.
                    </p>
                  )}
                  {mine ? (
                    <>
                      <ManageSubscriptionButton reportId={id} />
                      <div className="w-full border-t border-slate-100 my-5" />
                      <p className="text-xs text-slate-500 mb-3">This report is saved to your account.</p>
                      <Link
                        href="/account"
                        className="inline-flex items-center justify-center gap-1.5 w-full bg-slate-900 text-white text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-800 transition-colors"
                      >
                        Go to your dashboard
                      </Link>
                    </>
                  ) : (
                    <SaveReportForm vin={id} paidWith={payment?.email} />
                  )}
                </div>
              </div>
            ) : sample ? (
              /* ---- Sample: fictional vehicle, nothing to buy ---- */
              <div className="bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-100 p-6">
                <p className="text-xs uppercase tracking-widest text-blue-600 font-semibold">Sample report</p>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                  This sample describes a fictional vehicle, so it can&apos;t be unlocked. Run your own VIN for a free vehicle
                  preview; unlocking a vehicle&apos;s full report costs {reportPriceLine()}. {PER_VEHICLE_NOTE}
                </p>
                <Link
                  href="/#vin-search"
                  className="mt-5 inline-flex items-center justify-center w-full bg-primary text-white text-sm font-bold py-3 rounded-xl hover:brightness-110 transition"
                >
                  Check your own VIN
                </Link>
              </div>
            ) : (
              /* ---- Checkout panel ---- */
              <div className="bg-white rounded-3xl shadow-xl shadow-slate-900/10 border border-slate-100 overflow-hidden">
                <div className="bg-slate-900 px-6 py-5 text-white">
                  <p className="text-xs uppercase tracking-widest text-blue-300 font-semibold">Full report for this vehicle</p>
                  <p className="text-sm text-slate-300 mt-1">{title}</p>
                </div>
                <div className="p-6">
                  {justPaid && (
                    <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-relaxed text-slate-700" role="alert">
                      We couldn&apos;t find a payment for this vehicle. If you just paid, please don&apos;t pay again: reload this
                      page in a minute, or email {SUPPORT_EMAIL} with the VIN.
                    </p>
                  )}
                  <div className="flex items-end gap-2 mb-1">
                    <PriceCountUp cents={TRIAL_FEE} className="font-display text-5xl font-bold text-slate-900" />
                    <span className="text-slate-400 font-medium mb-1.5">today</span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium mb-5">
                    then <span className="font-bold text-slate-700">{formatPrice(TRIAL_MONTHLY)}/mo</span> after your {TRIAL_DAYS}-day trial, unless you cancel
                  </p>
                  <p className="text-[11px] text-slate-500 mb-5 leading-relaxed">
                    {PER_VEHICLE_NOTE} Already unlocked this vehicle?{' '}
                    <Link
                      href={initialEmail ? '/account' : `/login?next=${encodeURIComponent(`/report/${id}`)}`}
                      className="underline hover:text-slate-700"
                    >
                      Open it from your account
                    </Link>{' '}
                    — no need to buy it again.
                  </p>

                  <ul className="space-y-2.5 mb-6">
                    {TRIAL_PLAN.features.map((b) => (
                      <li key={b} className="flex items-start gap-2 text-sm text-slate-600">
                        <CheckCircle2 className="w-4 h-4 text-security mt-0.5 shrink-0" aria-hidden="true" />
                        {b}
                      </li>
                    ))}
                  </ul>

                  <TrialCheckout reportId={id} accountEmail={initialEmail} />

                  <div className="grid grid-cols-3 gap-2 mt-5 text-center">
                    {[
                      { icon: ShieldCheck, t: 'Secure' },
                      { icon: Clock, t: 'Online report' },
                      { icon: RotateCcw, t: 'Cancel anytime' },
                    ].map(({ icon: Icon, t }) => (
                      <div key={t} className="flex flex-col items-center gap-1 text-[11px] text-slate-400 font-medium">
                        <Icon className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-1.5 mt-4 text-xs text-slate-400">
              <Users className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
              Built on NMVTIS title data · Cancel anytime
            </div>
          </motion.aside>
        </div>
      </div>

      {!paid && !sample && <PayBar />}
    </div>
  );
}
