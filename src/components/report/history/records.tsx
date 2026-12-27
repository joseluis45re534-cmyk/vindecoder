'use client';

import type { ReactNode } from 'react';
import {
  OWNER_CURRENT, SALVAGE_KIND, auctionFields, auctionTitle, brandFields, brandText, dateText, dayText, isAftermarketRecall, isMileageBrand, listingText, milesOf, offChart, ownerPeriod, ownerTime, salvageFields, titleNote, usd,
  type DamageItem, type Finding, type HistoryModel, type MileagePoint, type TimelineEvent, type Tone,
} from '@/lib/history-model';
import { countText, outcomeOf, together } from '@/lib/report-format';
import type { AuctionRecord, Field, RecallRecord } from '@/lib/vehicle-history';
import CarMap from '@/components/report/history/CarMap';
import MileageChart, { chartReadings } from '@/components/report/history/MileageChart';
import { anchor, Fields, Fold, iconOf, Linked, Mark, Missing, Sub, Table, TONE, useFold, When } from '@/components/report/history/parts';
import { Thumb, usePhotos } from '@/components/report/history/Photos';

// The sections with the vehicle's records, in the order of the report. The words come from
// src/lib/history-model.ts, which the PDF prints from too.

type P = { m: HistoryModel };
const BOX = 'rounded-2xl border border-slate-200 p-4 sm:p-5';
const field = (label: string, value: string | undefined): Field[] => (value ? [{ label, value }] : []);

/** The middle of a table row: the record, and under it where it comes from. */
function Entry({ main, more, children }: { main: ReactNode; more?: string | false; children?: ReactNode }) {
  return (
    <>
      <span className="font-semibold text-slate-900">{main}</span>
      {more && <span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{more}</span>}
      {children}
    </>
  );
}

/** The findings behind the sign of a section, where its records don't show them by themselves. */
function Points({ points }: { points: Pick<Finding, 'tone' | 'title' | 'detail'>[] }) {
  if (!points.length) return null;
  return (
    <ul className="mb-6 space-y-2.5">
      {points.map((f, i) => (
        <li key={i} className={`flex items-start gap-3 rounded-2xl border p-4 ${TONE[f.tone].soft} ${TONE[f.tone].line}`}>
          <Mark tone={f.tone} />
          <div className="min-w-0">
            <p className="font-bold leading-snug text-slate-900">{f.title}</p>
            {f.detail && <p className="mt-0.5 text-sm leading-relaxed text-slate-700"><Linked text={f.detail} /></p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** What is odd about a mileage. */
function MileageNote({ p }: { p: MileagePoint }) {
  return (
    <span className={`mt-1 flex items-start gap-1.5 text-xs ${p.flag ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>
      {p.flag && <Mark tone={p.flag === 'drop' ? 'bad' : 'warn'} size="h-3.5 w-3.5" />} {p.note}
    </span>
  );
}

// ---------- History in date order ----------

const DOT: Record<Tone, string> = {
  bad: 'bg-red-100 text-red-700', warn: 'bg-amber-100 text-amber-800', ok: 'bg-emerald-100 text-emerald-800', info: 'bg-slate-100 text-slate-600',
  none: 'bg-slate-100 text-slate-600',
};

/** One event. On a phone the date and the mileage stand above it and the place below; on a wider
 *  screen the date is left of the line, and mileage and place are at the right. */
function Event({ m, e, rail }: { m: HistoryModel; e: TimelineEvent; rail: string }) {
  const Icon = iconOf(e.to);
  // When the mileage went down, that is what is wrong, not the title or the inspection it came with.
  const drop = !!e.miles && m.mileage.some((p) => p.flag === 'drop' && p.mileage === e.miles && dateText(p.date) === dayText(e.day));
  return (
    <li className="relative grid grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-x-3.5 pb-5 sm:grid-cols-[5.75rem_2.25rem_minmax(0,1fr)_minmax(0,11rem)] sm:grid-rows-[auto_1fr] sm:gap-x-4">
      {rail && <span aria-hidden="true" className={`absolute left-[17px] top-9 w-0.5 bg-slate-200 sm:left-[calc(5.75rem+1rem+17px)] ${rail}`} />}
      <p className="col-start-2 row-start-1 text-xs font-semibold text-slate-600 sm:col-start-1 sm:pt-[9px] sm:text-[13px]">{dayText(e.day)}</p>
      <span className={`col-start-1 row-span-3 row-start-1 flex h-9 w-9 items-center justify-center rounded-full sm:col-start-2 sm:row-span-2 ${DOT[e.tone]}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="col-span-2 col-start-2 row-start-2 min-w-0 sm:col-span-1 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:pt-[7px]">
        <p className="flex items-start gap-1.5 font-bold leading-snug text-slate-900">
          {(e.tone === 'bad' || e.tone === 'warn') && !drop && <Mark tone={e.tone} size="mt-0.5 h-4 w-4" />}
          <a href={anchor(m, e.to)} className="min-w-0 decoration-slate-300 underline-offset-4 hover:text-primary hover:underline pointer-coarse:-my-2.5 pointer-coarse:py-2.5">{e.title}</a>
        </p>
        {e.detail && <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{e.detail}</p>}
      </div>
      {e.miles && (
        <p className={`col-start-3 row-start-1 flex items-start justify-end gap-1.5 text-right text-xs font-bold tabular-nums sm:col-start-4 sm:pt-2 sm:text-sm ${drop ? TONE.bad.text : 'text-slate-900'}`}>
          {drop && <Mark tone="bad" size="h-4 w-4 sm:mt-0.5" />} {/\d/.test(e.miles) ? e.miles : `Mileage: ${e.miles}`}
        </p>
      )}
      {e.place && (
        <p className={`col-span-2 col-start-2 row-start-3 text-sm leading-relaxed text-slate-600 sm:col-span-1 sm:col-start-4 sm:text-right ${e.miles ? 'sm:row-start-2' : 'sm:row-start-1 sm:pt-[7px]'}`}>
          {e.place}
        </p>
      )}
    </li>
  );
}

export function Timeline({ m }: P) {
  const years = new Map<number, TimelineEvent[]>();
  for (const e of m.events) years.set(e.day.y, [...(years.get(e.day.y) ?? []), e]);
  const last = m.events[m.events.length - 1];
  return (
    <>
      <div className="-mb-5">
        {[...years].map(([year, events]) => (
          <div key={year} className="relative">
            <h3 className="pb-3 font-display text-lg font-bold leading-none text-slate-900">{year}</h3>
            <ol>
              {events.map((e, i) => (
                <Event key={i} m={m} e={e} rail={e === last ? '' : i === events.length - 1 ? 'max-sm:hidden sm:-bottom-[30px]' : 'bottom-0'} />
              ))}
            </ol>
          </div>
        ))}
      </div>
      {(m.undated > 0 || m.readingsLeftOut > 0) && (
        <p className="mt-6 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
          {m.undated > 0 && `${countText(m.undated, 'record without a date is listed only in its own section', 'records without a date are listed only in their own sections')}. `}
          {m.readingsLeftOut > 0 && `${countText(m.readingsLeftOut, 'plain mileage reading is', 'plain mileage readings are')} listed under Mileage instead.`}
        </p>
      )}
    </>
  );
}

// ---------- Titles ----------

/** The title brands that were looked up and that no state reported. */
export function ClearBrands({ m }: P) {
  const { brandsClear, brands, missing } = m.h;
  if (!brandsClear.length || missing.includes('titles')) return null;
  return (
    <Fold title={`${countText(brandsClear.length, `${brands.length ? 'other ' : ''}title brand`, `${brands.length ? 'other ' : ''}title brands`)} looked up, not reported for this VIN`} className="rounded-2xl border border-slate-200 px-4 py-1 sm:px-5">
      <ul className="gap-x-6 pb-3 text-sm leading-snug text-slate-700 sm:columns-2 md:columns-3">
        {brandsClear.map((b) => (
          <li key={b} className="flex break-inside-avoid gap-2 py-1">
            <Mark tone="ok" size="mt-0.5 h-3.5 w-3.5" quiet /> <span className="min-w-0">{b}</span>
          </li>
        ))}
      </ul>
    </Fold>
  );
}

export function Titles({ m }: P) {
  const { brands, titles } = m.h;
  const check = m.checks.find((c) => c.id === 'title')!;
  return (
    <div className="space-y-7">
      {check.note && (
        <p className={`flex items-start gap-3 rounded-2xl border p-4 text-sm leading-relaxed text-slate-700 ${TONE[check.tone].soft} ${TONE[check.tone].line}`}>
          <Mark tone={check.tone} /> <span className="min-w-0"><Linked text={check.note} /></span>
        </p>
      )}
      {brands.length > 0 && (
        <div>
          <Sub count={brands.length}>Title brands</Sub>
          <ul className="space-y-3">
            {brands.map((b, i) => (
              <li key={i} className={`rounded-2xl border p-4 sm:p-5 ${TONE[b.tone].soft} ${TONE[b.tone].line}`}>
                <h4 className="flex items-start gap-2 font-display text-lg font-bold leading-snug text-slate-900">
                  <Mark tone={b.tone} size="mt-0.5 h-5 w-5" /> <span className="min-w-0">{b.name || <Missing>Unnamed brand</Missing>}</span>
                </h4>
                {b.about && <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{b.about}</p>}
                <Fields fields={brandFields(b)} columns="grid-cols-2 sm:grid-cols-4" className="mt-4" />
              </li>
            ))}
          </ul>
        </div>
      )}
      {titles.length > 0 && (
        <div>
          <Sub count={titles.length}>Titles on record</Sub>
          <Table
            label="Titles on record, newest first"
            what="titles"
            head={['Date', 'State', 'Mileage']}
            rows={titles.map((t) => {
              const odd = m.mileage.find((p) => p.date === t.date && p.miles === t.miles && p.flag);
              return [
                <When key="d" date={t.date} />,
                <Entry key="e" main={t.state || <Missing />} more={titleNote(m, t)}>{odd && <MileageNote p={odd} />}</Entry>,
                t.mileage || <Missing key="m" />,
              ];
            })}
          />
        </div>
      )}
      <ClearBrands m={m} />
    </div>
  );
}

// ---------- Total loss, junk and salvage ----------

export function Salvage({ m }: P) {
  const fold = useFold(m.h.salvage.length, 8, 'records');
  const several = m.h.salvage.length > 1;
  return (
    <>
      <ul className={`grid gap-3 ${several ? 'md:grid-cols-2' : ''}`}>
        {m.h.salvage.map((r, i) => (
          <li key={i} {...fold.item(i)} className={BOX}>
            <h3 className="font-bold leading-snug text-slate-900">{r.by || 'Business not named'}</h3>
            <p className="mt-0.5 text-sm text-slate-600">{SALVAGE_KIND[r.kind]}, {dateText(r.date) || 'no date on record'}</p>
            <Fields fields={salvageFields(r).filter((f) => f.label !== 'Type of record' && f.label !== 'Date')} columns={several ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-4'} className="mt-3.5" />
          </li>
        ))}
      </ul>
      {fold.button}
    </>
  );
}

// ---------- Damage ----------

/** "Side" without saying left or right: both sides are marked. */
const eitherSide = (d: DamageItem) => d.zones.includes('left') && d.zones.includes('right') && !/left|right/i.test(d.text);

export function Damage({ m }: P) {
  // The numbers of the list stand on the areas they name. An entry that names no area has none.
  const drawn = m.damage.filter((d) => d.zones.length);
  const { tone } = m.checks.find((c) => c.id === 'damage')!;
  const list = (
    <ul className="divide-y divide-slate-100">
      {m.damage.map((d, i) => (
        <li key={i} className="flex gap-3.5 py-3.5 first:pt-0 last:pb-0">
          <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${d.zones.length ? TONE.bad.fill : ''}`}>
            {d.zones.length ? drawn.indexOf(d) + 1 : <Mark tone={tone} quiet />}
          </span>
          <div className="min-w-0">
            <p className="font-bold leading-snug text-slate-900">{d.text}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{d.from}{eitherSide(d) && '. The record does not say which side.'}</p>
          </div>
        </li>
      ))}
    </ul>
  );
  if (!drawn.length) return list;
  return (
    <div className="grid items-center gap-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <figure className={`mx-auto w-full max-w-md rounded-2xl bg-slate-50 p-4 ${m.damage.length > 4 ? 'md:sticky md:top-20 md:self-start' : ''}`}>
        <CarMap damage={drawn} />
        <figcaption className="mt-2 text-xs leading-relaxed text-slate-600">
          The numbers belong to the list. The drawing shows which areas the records name, not how bad the damage was.
        </figcaption>
      </figure>
      {list}
    </div>
  );
}

// ---------- Auctions and other sales ----------

function Auction({ a }: { a: AuctionRecord }) {
  const photos = usePhotos().of(a);
  const label = (i: number) => `Open photo ${i + 1} of ${photos.length}, ${auctionTitle(a)}`;
  const small = photos.slice(1, 5);
  return (
    <li className={BOX}>
      <h4 className="font-display text-lg font-bold leading-snug text-slate-900">{auctionTitle(a) || 'Salvage auction'}</h4>
      <div className={`mt-4 ${photos.length ? 'grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-6' : ''}`}>
        {photos.length > 0 && (
          <div>
            <Thumb photo={photos[0]} label={label(0)} />
            {small.length > 0 && (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {small.map((p, i) => (
                  <Thumb key={i} photo={p} label={i === 3 && photos.length > 5 ? `Open all ${photos.length} photos, ${auctionTitle(a)}` : label(i + 1)} className="rounded-lg">
                    {i === 3 && photos.length > 5 && (
                      <span className="absolute inset-0 flex items-center justify-center bg-slate-950/65 text-sm font-bold text-white">+{photos.length - 4}</span>
                    )}
                  </Thumb>
                ))}
              </div>
            )}
          </div>
        )}
        <Fields fields={auctionFields(a)} columns={photos.length ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-3'} />
      </div>
    </li>
  );
}

export function Sales({ m }: P) {
  const { auctions, listings } = m.h;
  return (
    <div className="space-y-7">
      {auctions.length > 0 && (
        <div>
          <Sub count={auctions.length}>Salvage auctions</Sub>
          <ul className="space-y-4">{auctions.map((a, i) => <Auction key={i} a={a} />)}</ul>
        </div>
      )}
      {listings.length > 0 && (
        <div>
          <Sub count={listings.length}>Other listings</Sub>
          <Table
            label="Other listings"
            what="listings"
            head={['Date', 'Listing', 'Price']}
            rows={listings.map((l) => [
              <When key="d" date={l.date} />,
              <Entry key="e" main={listingText(l) || <Missing>No details</Missing>} more={l.miles !== undefined && `Mileage: ${milesOf(l.miles)}`} />,
              usd(l.price) || <Missing key="p">Not listed</Missing>,
            ])}
          />
        </div>
      )}
    </div>
  );
}

// ---------- Photos ----------

function AuctionPhotos({ a, alone }: { a: AuctionRecord; alone: boolean }) {
  const photos = usePhotos().of(a);
  const fold = useFold(photos.length, 12, 'photos');
  if (!photos.length) return null;
  return (
    <div>
      {!alone && <Sub count={photos.length}>{photos[0].from}</Sub>}
      <ul className="grid grid-cols-3 gap-2 sm:gap-2.5 md:grid-cols-4">
        {photos.map((p, i) => (
          <li key={i} {...fold.item(i)}><Thumb photo={p} label={`Open photo ${i + 1} of ${photos.length}, ${p.from}`} /></li>
        ))}
      </ul>
      {fold.button}
    </div>
  );
}

export function Photos({ m }: P) {
  const { lost } = usePhotos();
  const withPhotos = m.h.auctions.filter((a) => a.photos.length);
  return (
    <div className="space-y-7">
      {withPhotos.map((a, i) => <AuctionPhotos key={i} a={a} alone={m.h.auctions.length === 1} />)}
      {lost > 0 && <p className="text-sm text-slate-600">{countText(lost, 'photo', 'photos')} could not be loaded.</p>}
    </div>
  );
}

// ---------- Owners ----------

/** One line per owner on a wide screen, one block per owner on a phone. */
export function Owners({ m }: P) {
  const { owners } = m.h;
  const fold = useFold(owners.length, 10, 'owners');
  const columns = ['Owned', 'For', 'Place', 'Use', 'Last mileage'];
  return (
    <>
      <Points points={m.findings.filter((f) => f.to === 'owners')} />
      <div data-scrolls className="md:overflow-x-auto">
        <table role="table" className="w-full text-left text-sm leading-snug wrap-break-word max-md:block">
          <caption className="sr-only">Owners, the first one on top</caption>
          <thead role="rowgroup" className="max-md:sr-only">
            <tr role="row" className="border-b border-slate-200 text-xs text-slate-500">
              {['Owner', ...columns].map((c) => <th key={c} role="columnheader" scope="col" className="pb-2 pr-4 font-semibold last:pr-0 last:text-right">{c}</th>)}
            </tr>
          </thead>
          <tbody role="rowgroup" className="max-md:block">
            {owners.map((o, i) => (
              <tr key={i} role="row" {...fold.item(i)} className="border-b border-slate-100 last:border-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-5 max-md:gap-y-3 max-md:py-5 max-md:first:pt-0 max-md:last:pb-0">
                <th role="rowheader" scope="row" className="font-bold text-slate-900 max-md:col-span-2 md:py-3 md:pr-4">
                  <span className="flex items-center gap-3">
                    <span className="inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 px-1.5 font-display text-slate-700"><span className="sr-only">Owner </span>{o.number}</span>
                    <span className="md:hidden" aria-hidden="true">Owner {o.number}</span>
                    {o.current && <span className="text-xs font-medium text-slate-600 md:hidden">{OWNER_CURRENT}</span>}
                  </span>
                </th>
                {[(o.from || o.to) && ownerPeriod(o), ownerTime(o), o.place, o.use, milesOf(o.miles)].map((value, k) => (
                  <td key={k} role="cell" data-label={columns[k]} className={`font-semibold text-slate-900 before:mb-0.5 before:block before:text-xs before:font-normal before:text-slate-600 before:content-[attr(data-label)] md:py-3 md:pr-4 md:before:hidden md:last:pr-0 md:last:text-right ${value ? '' : 'max-md:hidden'} ${k === 4 ? 'tabular-nums md:whitespace-nowrap' : ''}`}>
                    {value || <Missing />}
                    {k === 0 && o.current && <span className="mt-0.5 block text-xs font-medium text-slate-600 max-md:hidden">{OWNER_CURRENT}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fold.button}
    </>
  );
}

// ---------- Mileage ----------

export function Odometer({ m }: P) {
  const readings = chartReadings(m);
  const off = readings.length ? m.mileage.length - readings.length : 0;
  // A state's brand about the mileage belongs here too.
  const brands = m.h.brands.filter(isMileageBrand).map((b) => ({
    tone: b.tone, title: `Title brand: ${brandText(b)}`, detail: [b.by, dateText(b.date)].filter(Boolean).join(' · '),
  }));
  const fact = (label: string, value: string, note: string) => (
    <div>
      <dt className="text-xs text-slate-600">{label}</dt>
      <dd className="mt-0.5 font-display text-2xl font-bold tabular-nums text-slate-900">
        {value}
        {note && <span className="mt-0.5 block font-sans text-xs font-normal text-slate-600">{note}</span>}
      </dd>
    </div>
  );
  return (
    <div className="space-y-7">
      <Points points={[...m.findings.filter((f) => f.to === 'odometer'), ...brands]} />
      {(m.latest?.mileage || m.perYear) && (
        <dl className="flex flex-wrap gap-x-10 gap-y-4">
          {m.latest?.mileage && fact('Last mileage', m.latest.mileage, dateText(m.latest.date))}
          {readings.length > 0 && fact('First reading', readings[0].mileage, dayText(readings[0].day))}
          {m.perYear && fact('Average per year', m.perYear, 'Between the first and the last reading')}
        </dl>
      )}
      {readings.length > 0 && (
        <div>
          <MileageChart readings={readings} />
          {off > 0 && (
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {offChart(off)}
            </p>
          )}
        </div>
      )}
      <Table
        label="Mileage on record, oldest first"
        what="readings"
        head={['Date', 'Source', 'Mileage']}
        rows={m.mileage.map((p) => [
          <When key="d" date={p.date} />,
          <Entry key="e" main={p.source || <Missing />} more={[p.place, p.event].filter(Boolean).join(' · ')}>
            {p.note && <MileageNote p={p} />}
          </Entry>,
          p.mileage || <Missing key="m" />,
        ])}
      />
    </div>
  );
}

// ---------- Theft, liens, impounds and title entries ----------

export function Thefts({ m }: P) {
  // An open record matters most.
  const thefts = [...m.h.thefts].sort((a, b) => Number(b.active) - Number(a.active));
  return (
    <ul className="space-y-3">
      {thefts.map((t, i) => {
        const tone = t.active ? 'bad' : 'warn';
        return (
          <li key={i} className={`rounded-2xl border p-4 sm:p-5 ${TONE[tone].soft} ${TONE[tone].line}`}>
            <h3 className="flex items-start gap-2 font-bold leading-snug text-slate-900">
              <Mark tone={tone} /> {t.active ? 'Open theft record' : 'Past theft record'}
            </h3>
            <Fields
              fields={[...field('State', t.state), { label: 'Last change', value: dateText(t.date) || 'No date on record' }, ...field('Status', t.status)]}
              columns="grid-cols-2 sm:grid-cols-3"
              className="mt-3"
            />
          </li>
        );
      })}
    </ul>
  );
}

function Lines({ rows, tone }: { rows: [main: string, date: string][]; tone: Tone }) {
  return (
    <ul className={`grid gap-2.5 ${rows.length > 1 ? 'md:grid-cols-2' : ''}`}>
      {rows.map(([main, date], i) => (
        <li key={i} className={`flex items-start gap-3 rounded-2xl border p-4 ${TONE[tone].soft} ${TONE[tone].line}`}>
          <Mark tone={tone} />
          <p className="min-w-0 flex-1 font-bold leading-snug text-slate-900">
            {main}
            <span className="mt-0.5 block text-sm font-normal text-slate-700">{dateText(date) || 'No date on record'}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

export function Liens({ m }: P) {
  const { liens, impounds, titleEntries } = m.h;
  return (
    <div className="space-y-7">
      {liens.length > 0 && (
        <div>
          <Sub count={liens.length}>Liens reported by a lender</Sub>
          <Lines tone="bad" rows={liens.map((l) => [l.holder || 'Lender not named', l.date])} />
          <p className="mt-2.5 text-sm text-slate-600">{liens.length > 1 ? 'They' : 'It'} may not be on the title.</p>
        </div>
      )}
      {impounds.length > 0 && (
        <div>
          <Sub count={impounds.length}>Impounds</Sub>
          <Lines tone="warn" rows={impounds.map((i) => [i.state ? `Impounded in ${i.state}` : 'Impounded', i.date])} />
        </div>
      )}
      {titleEntries.length > 0 && (
        <div>
          <Sub count={titleEntries.length}>Title and registration entries</Sub>
          <Table
            label="Title and registration entries"
            what="entries"
            head={['Date', 'Entry', 'Mileage']}
            rows={titleEntries.map((t) => [
              <When key="d" date={t.date} />,
              <Entry key="e" main={together(t.events) || <Missing>No details</Missing>} more={[t.place, t.source].filter(Boolean).join(' · ')} />,
              t.mileage || <Missing key="m" />,
            ])}
          />
        </div>
      )}
    </div>
  );
}

// ---------- Inspections ----------

export function Inspections({ m }: P) {
  return (
    <>
      <Points points={m.findings.filter((f) => f.to === 'inspections')} />
      <Table
        label="Inspections, oldest first"
        what="visits"
        head={['Date', 'Result', 'Mileage']}
        rows={m.h.inspections.map((v) => {
          // Failed for good, or passed later: the timeline has worked that out.
          const failed = m.events.find((e) => e.to === 'inspections' && dayText(e.day) === dateText(v.date) && v.results.includes(e.title))?.tone === 'bad' ? 'bad' : 'warn';
          return [
            <When key="d" date={v.date} />,
            <Entry
              key="e"
              main={v.results.map((r, i) => (
                <span key={i} className="mb-0.5 flex items-start gap-1.5">
                  {outcomeOf(r) && <Mark tone={outcomeOf(r) === 'failed' ? failed : 'ok'} size="mt-px h-4 w-4" quiet />} <span className="min-w-0">{r}</span>
                </span>
              ))}
              more={[v.place, v.source].filter(Boolean).join(' · ')}
            >
              {!v.results.length && <Missing>No result</Missing>}
            </Entry>,
            v.mileage || <Missing key="m" />,
          ];
        })}
      />
    </>
  );
}

// ---------- Recalls ----------

function Recall({ r }: { r: RecallRecord }) {
  const about = [r.date && dateText(r.date), r.campaign && `NHTSA campaign ${r.campaign}`, r.maker].filter(Boolean).join(' · ');
  const more = [...field('Consequence', r.consequence), ...field('Remedy', r.remedy), ...field('Notes', r.notes)];
  const names = more.map((f, i) => (i ? f.label.toLowerCase() : f.label));
  return (
    <>
      <h3 className="font-bold leading-snug text-slate-900">{r.component || 'Recall'}</h3>
      {about && <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">{about}</p>}
      {isAftermarketRecall(r) && (
        <p className={`mt-2 flex items-start gap-2 text-sm font-semibold leading-snug ${TONE.info.text}`}>
          <Mark tone="info" size="h-4 w-4 mt-px" /> <span className="min-w-0">For parts or accessories that were sold separately.</span>
        </p>
      )}
      {r.summary && <p className="mt-2 text-sm leading-relaxed text-slate-700"><Linked text={r.summary} /></p>}
      {more.length > 0 && (
        <Fold title={names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]} className="mt-1">
          <dl className="space-y-3 rounded-2xl bg-slate-50 p-4">
            {more.map((f) => (
              <div key={f.label}>
                <dt className="text-xs font-semibold text-slate-600">{f.label}</dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-slate-700"><Linked text={f.value} /></dd>
              </div>
            ))}
          </dl>
        </Fold>
      )}
    </>
  );
}

export function Recalls({ m }: P) {
  const fold = useFold(m.h.recalls.length, 5, 'recalls');
  return (
    <>
      <ul className="divide-y divide-slate-200">
        {m.h.recalls.map((r, i) => <li key={i} {...fold.item(i)} className="py-5 first:pt-0 last:pb-0"><Recall r={r} /></li>)}
      </ul>
      {fold.button}
    </>
  );
}

// ---------- Checked without a record, and other records ----------

export function Checked({ m }: P) {
  return (
    <div className="space-y-6">
      <ul className="divide-y divide-slate-100">
        {m.checks.filter((c) => c.to === 'checked').map((c) => (
          <li key={c.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
            <Mark tone={c.tone} />
            <div className="min-w-0">
              <h3 className="font-bold leading-snug text-slate-900">{c.label}: <span className={TONE[c.tone].text}>{c.status}</span></h3>
              {c.note && <p className="mt-1 text-sm leading-relaxed text-slate-600"><Linked text={c.note} /></p>}
            </div>
          </li>
        ))}
      </ul>
      {!m.sections.some((s) => s.id === 'title') && <ClearBrands m={m} />}
    </div>
  );
}

export function Other({ records }: { records: Field[][] }): ReactNode {
  return (
    <ul className="space-y-3">
      {records.map((fields, i) => (
        <li key={i} className={BOX}>
          {fields.length ? (
            <Fields fields={fields.map((f) => (/date/i.test(f.label) ? { ...f, value: dateText(f.value) } : f))} />
          ) : (
            <p className="text-sm text-slate-600">No details came with this record.</p>
          )}
        </li>
      ))}
    </ul>
  );
}
