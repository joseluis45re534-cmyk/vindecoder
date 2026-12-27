'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { chartPoints, dayText, type Day, type HistoryModel, type MileagePoint } from '@/lib/history-model';
import { dayNumber, yearsOf } from '@/lib/pdf/report-model';
import { thousands } from '@/lib/report-format';
import { Mark } from '@/components/report/history/parts';

// The mileage on record over time: one line, one dot per reading. Only readings of the report are
// drawn, none are filled in. The table under the chart has all of them, so nothing depends on the
// chart. Pointing at it, tapping it or moving through it with the arrow keys shows one day's
// readings.

type Reading = MileagePoint & { day: Day; miles: number };

/** The readings a chart can show, or none when they are all from one day. */
export function chartReadings(m: HistoryModel): Reading[] {
  const usable = chartPoints(m);
  return usable.length > 1 && yearsOf(usable[usable.length - 1].day) > yearsOf(usable[0].day) ? usable : [];
}

const [TOP, BOTTOM, LEFT, RIGHT] = [30, 30, 44, 14];

/** Round steps for the mileage axis, so that three to five lines cover the readings. */
function milesAxis(peak: number): number[] {
  const rough = Math.max(peak, 4) / 4;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((v) => v * size).find((v) => v >= rough)!;
  return Array.from({ length: Math.ceil(peak / step) + 1 }, (_, i) => i * step);
}

/** Years for the time axis, months for a short history, or else the first and the last day. */
function timeAxis(from: Day, to: Day, width: number): { t: number; text: string }[] {
  const [a, b] = [yearsOf(from), yearsOf(to)];
  const spread = (gap: number, steps: number[]) => steps.find((s) => (s / (b - a)) * width >= gap) ?? steps[steps.length - 1];
  const years = spread(48, [1, 2, 5, 10, 20]);
  const ticks: { t: number; text: string }[] = [];
  for (let y = Math.ceil(a / years) * years; y <= b; y += years) ticks.push({ t: y, text: String(y) });
  if (ticks.length > 1) return ticks;
  const months = spread(72, [1, 2, 3, 6]);
  ticks.length = 0;
  for (let n = Math.ceil((a * 12) / months - 0.01) * months; n <= b * 12; n += months) {
    ticks.push({ t: n / 12, text: dayText({ y: Math.floor(n / 12), m: (n % 12) + 1, d: 0 }) });
  }
  return ticks.length > 1 ? ticks : [from, to].map((d) => ({ t: yearsOf(d), text: dayText(d) }));
}

export default function MileageChart({ readings }: { readings: Reading[] }) {
  const box = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [width, setWidth] = useState(720);
  const [shown, setShown] = useState<number | null>(null);

  // Before the first paint, so the page is never wider than a phone's screen for a moment.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setWidth(Math.max(160, Math.round(el.clientWidth)));
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    // The card is narrower on paper (Letter or A4) than on a wide screen, and nothing measures it there.
    const paper = () => flushSync(() => setWidth((w) => Math.min(w, 600)));
    window.addEventListener('beforeprint', paper);
    window.addEventListener('afterprint', fit);
    return () => {
      seen.disconnect();
      window.removeEventListener('beforeprint', paper);
      window.removeEventListener('afterprint', fit);
    };
  }, []);

  // After a tap the readings stay up until the next tap somewhere else.
  const open = shown !== null;
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setShown(null); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const days = new Map<number, Reading[]>();
  for (const r of readings) days.set(dayNumber(r.day), [...(days.get(dayNumber(r.day)) ?? []), r]);
  const stops = [...days.values()];
  const last = stops.length - 1;
  const [current, setCurrent] = useState(last);

  const height = width < 480 ? 236 : 276;
  const [right, base] = [width - RIGHT, height - BOTTOM];
  const axis = milesAxis(Math.max(...readings.map((r) => r.miles)));
  const top = axis[axis.length - 1];
  const [from, to] = [readings[0].day, readings[readings.length - 1].day];
  const inner = right - LEFT - 20;
  const px = (t: number) => LEFT + 10 + ((t - yearsOf(from)) / (yearsOf(to) - yearsOf(from))) * inner;
  const x = (r: Reading) => px(yearsOf(r.day));
  const y = (r: Reading) => base - (r.miles / top) * (base - TOP);
  const compact = top >= 10_000;

  // A mileage that was sent again with a later title is no new reading, so the line passes it by.
  const line = readings.filter((r) => r.flag !== 'repeat');
  const path = line.map((r, i) => `${i ? 'L' : 'M'}${x(r).toFixed(1)} ${y(r).toFixed(1)}`).join('');

  // Written out: the newest reading, each drop and the reading before it, as far as there is room.
  const drops = line.filter((r) => r.flag === 'drop');
  const labels: { x: number; y: number; w: number; text: string }[] = [];
  for (const r of [line[line.length - 1], ...drops.flatMap((d) => [d, line[line.indexOf(d) - 1] ?? d])]) {
    const w = r.mileage.length * 6.9;
    const lx = Math.min(Math.max(x(r), LEFT + w / 2), width - w / 2 - 2);
    const free = (ly: number) =>
      ly < base - 4 && !labels.some((l) => Math.abs(l.x - lx) < (l.w + w) / 2 + 6 && Math.abs(l.y - ly) < 16) &&
      !readings.some((o) => o !== r && Math.abs(x(o) - lx) < w / 2 + 8 && Math.abs(y(o) - (ly - 4)) < 13);
    const ly = (r.flag === 'drop' ? [y(r) + 24, y(r) - 14] : [y(r) - 13, y(r) + 22]).find(free);
    if (ly !== undefined && !labels.some((l) => l.text === r.mileage && Math.abs(l.x - lx) < 1)) labels.push({ x: lx, y: ly, w, text: r.mileage });
  }

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setShown(stops.reduce((best, s, i) => (Math.abs(x(s[0]) - at) < Math.abs(x(stops[best][0]) - at) ? i : best), 0));
  };
  const move = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setShown(null);
    const next = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    buttons.current[Math.min(last, Math.max(0, next))]?.focus();
  };

  const now = shown === null ? null : stops[shown];
  const TIP = Math.min(232, width);
  const flags = [...new Map(readings.filter((r) => r.flag).map((r) => [r.flag, r.note])).entries()];

  return (
    <div>
      <div ref={box} className="relative w-full break-inside-avoid" style={{ height }}>
        <svg width={width} height={height} className="absolute inset-0 overflow-visible" role="img"
          aria-label={`Mileage over time, from ${readings[0].mileage} on ${dayText(from)} to ${readings[readings.length - 1].mileage} on ${dayText(to)}. The table below lists every reading.`}>
          <text x="0" y="12" className="fill-slate-500 text-[12px]">Miles</text>
          {axis.map((v) => (
            <g key={v}>
              <line x1={LEFT} x2={right} y1={base - (v / top) * (base - TOP)} y2={base - (v / top) * (base - TOP)} className={v ? 'stroke-slate-200' : 'stroke-slate-400'} />
              <text x={LEFT - 8} y={base - (v / top) * (base - TOP) + 4} textAnchor="end" className="fill-slate-500 text-[12px] tabular-nums">
                {compact ? (v ? `${v / 1000}K` : '0') : thousands(v)}
              </text>
            </g>
          ))}
          {timeAxis(from, to, inner).map((tick) => {
            const half = tick.text.length * 3.4;
            return <text key={tick.text} x={Math.min(Math.max(px(tick.t), half), width - half)} y={height - 8} textAnchor="middle" className="fill-slate-500 text-[12px] tabular-nums">{tick.text}</text>;
          })}
          {line.length > 1 && <path d={`${path}L${x(line[line.length - 1]).toFixed(1)} ${base}L${x(line[0]).toFixed(1)} ${base}Z`} className="fill-primary/8" />}
          <path d={path} className="fill-none stroke-primary" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {now && <line x1={x(now[0])} x2={x(now[0])} y1={TOP - 8} y2={base} className="stroke-slate-500" />}
          {readings.map((r, i) =>
            r.flag ? null : <circle key={i} cx={x(r)} cy={y(r)} r={now?.includes(r) ? 6.5 : 4.5} className="fill-primary stroke-white" strokeWidth="2" />,
          )}
          {labels.map((l) => (
            <text key={`${l.x}|${l.y}`} x={l.x} y={l.y} textAnchor="middle" className="fill-slate-900 stroke-white text-[12px] font-bold tabular-nums" strokeWidth="4" paintOrder="stroke">
              {l.text}
            </text>
          ))}
        </svg>
        {/* The signs of the readings that need a look: a shape of their own, not just a color */}
        {readings.map((r, i) =>
          r.flag ? (
            <span key={i} aria-hidden="true" className="absolute flex -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-0.5" style={{ left: x(r), top: y(r) }}>
              <Mark tone={r.flag === 'drop' ? 'bad' : 'warn'} size="w-4 h-4" quiet />
            </span>
          ) : null,
        )}
        <div
          className="absolute inset-0 touch-pan-y cursor-crosshair"
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setShown(null); }}
        />
        <div role="group" aria-label="Readings by date. Move with the left and right arrow keys." onKeyDown={move}>
          {stops.map((s, i) => (
            <button
              key={i}
              ref={(el) => { buttons.current[i] = el; }}
              type="button"
              tabIndex={i === current ? 0 : -1}
              aria-label={s.map((r) => [dayText(r.day), r.mileage, r.source, r.place, r.event, r.note].filter(Boolean).join(', ')).join('; ')}
              onFocus={() => { setCurrent(i); setShown(i); }}
              onBlur={() => setShown(null)}
              className="pointer-events-none absolute w-7 -translate-x-1/2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              style={{ left: x(s[0]), top: TOP - 8, height: base - TOP + 8 }}
            />
          ))}
        </div>
        {now && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-snug text-slate-600 shadow-xl shadow-slate-900/10"
            style={{ width: TIP, left: Math.min(Math.max(x(now[0]) - TIP / 2, 0), width - TIP), bottom: height - Math.min(...now.map(y)) + 16 }}
          >
            {now.map((r, i) => (
              <div key={i}>
                <p className="flex items-baseline justify-between gap-3">
                  <strong className="text-sm font-bold tabular-nums text-slate-900">{r.mileage}</strong>
                  <span>{dayText(r.day)}</span>
                </p>
                <p>{[r.source, r.place].filter(Boolean).join(', ')}</p>
                {r.event && <p>{r.event}</p>}
                {r.note && (
                  <p className="mt-1 flex items-start gap-1.5 font-semibold text-slate-800">
                    {r.flag && <Mark tone={r.flag === 'drop' ? 'bad' : 'warn'} size="w-3.5 h-3.5" quiet />}
                    {r.note}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {flags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600">
          {flags.map(([flag, note]) => (
            <li key={flag} className="flex items-center gap-1.5">
              <Mark tone={flag === 'drop' ? 'bad' : 'warn'} size="w-4 h-4" quiet /> {note}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
