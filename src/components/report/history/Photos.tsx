'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { auctionTitle, dateText, type HistoryModel } from '@/lib/history-model';
import type { AuctionRecord } from '@/lib/vehicle-history';

// The photos of the auction listings: small ones that open a large view, and that view. A photo that
// doesn't load is taken out everywhere, so nobody looks at a broken picture.

export interface Photo {
  src: string;
  /** "IAAI, lot 24293176, Aug 14, 2023" */
  from: string;
}

interface Gallery {
  /** The photos of one auction, without those that failed. */
  of: (a: AuctionRecord) => Photo[];
  open: (p: Photo) => void;
  failed: (src: string) => void;
  lost: number;
}
const Context = createContext<Gallery | null>(null);
export const usePhotos = (): Gallery => useContext(Context)!;

export function PhotoProvider({ m, children }: { m: HistoryModel; children: ReactNode }) {
  const [bad, setBad] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState<Photo | null>(null);
  const byAuction = useMemo(
    () => new Map(m.h.auctions.map((a) => [a, a.photos.map((src): Photo => ({ src, from: [auctionTitle(a), dateText(a.date)].filter(Boolean).join(', ') }))])),
    [m],
  );
  const all = useMemo(() => [...byAuction.values()].flat(), [byAuction]);
  const good = useMemo(() => all.filter((p) => !bad.has(p.src)), [all, bad]);
  const failed = useCallback((src: string) => setBad((old) => (old.has(src) ? old : new Set(old).add(src))), []);
  const gallery = useMemo<Gallery>(
    () => ({ of: (a) => (byAuction.get(a) ?? []).filter((p) => !bad.has(p.src)), open: setShown, failed, lost: all.length - good.length }),
    [byAuction, bad, failed, all, good],
  );
  return (
    <Context.Provider value={gallery}>
      {children}
      {shown && <Viewer photos={good} start={shown} name={m.name} onFailed={failed} onClose={() => setShown(null)} />}
    </Context.Provider>
  );
}

/** A photo of a set shape, so the page doesn't jump while photos load. */
export function Thumb({ photo, label, className = '', children }: { photo: Photo; label: string; className?: string; children?: ReactNode }) {
  const { open, failed } = usePhotos();
  return (
    <button
      type="button"
      onClick={() => open(photo)}
      aria-label={label}
      className={`group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.src}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => failed(photo.src)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      {children}
    </button>
  );
}

const ROUND = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white';

/** The large view. The browser's own dialog keeps the focus inside, closes on Escape and gives the
 *  focus back to the small photo. */
function Viewer({ photos, start, name, onFailed, onClose }: { photos: Photo[]; start: Photo; name: string; onFailed: (src: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const from = useRef<number | null>(null);
  // The photo itself, not only its place: an earlier one that fails to load moves the others up.
  const [at, setAt] = useState(() => ({ photo: start, i: Math.max(0, photos.indexOf(start)) }));
  const [zoomed, setZoomed] = useState(false); // with two fingers: a finger then moves around in the photo instead of going on
  const count = photos.length;
  const found = photos.indexOf(at.photo);
  const i = found < 0 ? Math.min(at.i, count - 1) : found;
  const photo = photos[i];
  const go = (to: number) => {
    const n = (to + count) % count;
    setAt({ photo: photos[n], i: n });
  };
  const step = (by: -1 | 1, className: string, ref?: Ref<HTMLButtonElement>) => {
    const Icon = by < 0 ? ChevronLeft : ChevronRight;
    return (
      <button ref={ref} type="button" onClick={() => go(i + by)} aria-label={by < 0 ? 'Previous photo' : 'Next photo'} className={`${ROUND} ${className}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </button>
    );
  };

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!el.open) el.showModal();
    next.current?.focus();
    const page = document.documentElement.style;
    page.overflow = 'hidden'; // the page behind must not scroll along
    const view = window.visualViewport;
    const look = () => setZoomed(!!view && view.scale > 1.05);
    view?.addEventListener('resize', look);
    return () => {
      page.overflow = '';
      view?.removeEventListener('resize', look);
    };
  }, []);

  useEffect(() => { if (!count) dialog.current?.close(); }, [count]);

  return (
    <dialog
      ref={dialog}
      aria-label={`Photos of the ${name}`}
      onClose={onClose}
      onKeyDown={(e) => {
        const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: count - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        go(to);
      }}
      onPointerDown={(e) => { from.current = e.pointerType !== 'mouse' && e.isPrimary && !zoomed ? e.clientX : null; }}
      onPointerUp={(e) => {
        const by = from.current === null ? 0 : e.clientX - from.current;
        from.current = null;
        if (Math.abs(by) > 50) go(by > 0 ? i - 1 : i + 1);
      }}
      className={`m-0 h-dvh max-h-none w-screen max-w-none bg-slate-950 p-0 text-white backdrop:bg-slate-950 ${zoomed ? 'touch-auto' : 'touch-pan-y touch-pinch-zoom'}`}
    >
      {photo && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <p className="min-w-0 text-sm leading-snug" aria-live="polite">
              <strong className="font-bold tabular-nums">Photo {i + 1} of {count}</strong>
              <span className="block truncate text-slate-300">{photo.from}</span>
            </p>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className={ROUND}>
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center gap-3 sm:px-4">
            {count > 1 && step(-1, 'max-sm:hidden')}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={photo.src} src={photo.src} alt={`${name}, ${photo.from}`} onError={() => onFailed(photo.src)} className="h-full min-w-0 flex-1 select-none object-contain" draggable={false} />
            {count > 1 && step(1, 'max-sm:hidden', next)}
          </div>
          {count > 1 && <div className="flex justify-center gap-4 px-4 py-4 sm:hidden">{step(-1, '')}{step(1, '')}</div>}
          <div className="h-3 max-sm:hidden" />
        </div>
      )}
    </dialog>
  );
}
