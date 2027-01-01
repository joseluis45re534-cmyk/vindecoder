import { Fragment } from 'react';
import type { ModelOlder } from '@/lib/model-older';
import { MODEL_OLDER_RETRIEVED } from '@/lib/model-older-stats';
import { none, thinNote, topYears } from '@/lib/model-pages';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { count, listText, percent, plural, shortDate, thePart, yearsText } from '@/lib/wording';
import RecallItem from '@/components/RecallItem';
import ComplaintAreas from './ComplaintAreas';

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;
const head = 'px-3 py-2.5 font-semibold';
const cell = 'px-3 py-2 text-slate-700';

/** "The 2013 model year has the most complaints (1,204), the 2015 model year the most recalls (14)." */
function peaks(o: ModelOlder): string {
  const year = (figure: 'complaints' | 'recalls', least: number) => {
    const top = topYears(o, figure);
    return top && top.most >= least ? { years: yearsText(top.years), two: top.years.length > 1, most: count(top.most) } : null;
  };
  const complaints = year('complaints', 10);
  const recalls = year('recalls', 3);
  const has = (p: { two: boolean }) => (p.two ? 'model years have' : 'model year has');
  if (complaints && recalls && complaints.years === recalls.years && !complaints.two) {
    return `The ${complaints.years} model year has the most of both: ${complaints.most} complaints and ${recalls.most} recalls.`;
  }
  const each = (p: { two: boolean }) => (p.two ? ' each' : '');
  return [
    complaints && `The ${complaints.years} ${has(complaints)} the most complaints (${complaints.most}${each(complaints)}).`,
    recalls && `The ${recalls.years} ${has(recalls)} the most recalls (${recalls.most}${each(recalls)}).`,
  ].filter(Boolean).join(' ');
}

/** NHTSA's name for a truck without its size, when recalls were counted under it: "SILVERADO" for the Silverado 1500. */
function nameWithoutSize(label: string, names: string[]): string | undefined {
  const words = label.toUpperCase().split(' ');
  return /^\d{4}$/.test(words.at(-1) ?? '') ? names.find((n) => n === words.at(-2)) : undefined;
}

const yearBefore = `${Number(MODEL_OLDER_RETRIEVED.slice(0, 4)) - 1}${MODEL_OLDER_RETRIEVED.slice(4)}`;

/** "Of the 29 recalls, these had the most vehicles still waiting for the repair …": how scripts/fetch-model-nhtsa.mjs chose them. */
function chosen(o: ModelOlder, facts: { warned: boolean; waiting: boolean; these: string }): string {
  if (!o.others.length) return `${o.recalls === 1 ? 'The recall' : 'The recalls'} of these model years, in NHTSA's own words.`;
  const of = `Of the ${plural(o.recalls, 'recall')}, ${facts.these}`;
  const one = o.named.length === 1;
  if (!facts.waiting) return facts.warned ? `${of} ${one ? 'carries' : 'carry'} a warning of NHTSA's.` : `${of} ${one ? 'concerns' : 'concern'} the most vehicles.`;
  const warning = facts.warned ? `${one ? 'carries' : 'carry'} a warning of NHTSA's or ` : '';
  return `${of} ${warning}had the most vehicles still waiting for the repair when the maker last reported to NHTSA.`;
}

/** Recalls and owner complaints for the model years before the ones above it: most used cars for sale are that old.
 *  `alone`: the model is no longer sold and NHTSA has no newer year of it, so nothing stands above. `thin`: see thinYears(). */
export default function OlderModels({ label, o, alone, thin }: { label: string; o: ModelOlder; alone: boolean; thin: number[] }) {
  const span = yearsText(o.years.map((y) => y.year));
  const top = o.complaintAreas[0];
  const parts = o.years.some((y) => y.complaintPart);
  const gaps = o.years.some((y) => y.recalls === null || y.complaints === null);
  const warned = o.named.some((c) => c.doNotDrive || c.parkOutside);
  const shares = o.named.some((c) => c.repaired !== undefined);
  const tooNew = o.named.filter((c) => c.repaired === undefined && c.date > yearBefore);
  const these = o.named.length === 1 ? 'this one' : 'these';
  const noSize = nameWithoutSize(label, o.names);
  const most = peaks(o);

  return (
    <>
      <h2 id="older-models">
        {alone ? `${label} recalls and complaints by year` : `Older ${label} models: recalls and complaints by year`}
        {/* "2010–2014" stays in one piece, "2010–2014 and 2016–2019" may wrap */}
        {`(${span})`.split(' ').map((part, i) => <Fragment key={i}>{' '}<span className="whitespace-nowrap">{part}</span></Fragment>)}
      </h2>
      <p>
        For the {span} {label}, NHTSA lists <strong>{none(o.recalls, 'recall')}</strong> and{' '}
        <strong>{none(o.complaints, 'owner complaint')}</strong>. {most && `${most} `}
        {top && top.count > 2 && (
          <>Owners {!alone && 'of these years '}complain most about <strong>{thePart(top.part)}</strong> ({plural(top.count, 'complaint')}).</>
        )}
      </p>
      <div className="not-prose overflow-x-auto my-6">
        <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
          <caption className="sr-only">NHTSA recalls and owner complaints for the {span} {label}, by model year</caption>
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th scope="col" className={head}>Model year</th>
              <th scope="col" className={head}>Recalls</th>
              <th scope="col" className={head}>Owner complaints</th>
              {parts && <th scope="col" className={head}>Named most by owners</th>}
            </tr>
          </thead>
          <tbody>
            {[...o.years].reverse().map((y) => (
              <tr key={y.year} className="border-t border-slate-100 align-top">
                <th scope="row" className="px-3 py-2 font-semibold text-slate-900 text-left">{y.year}</th>
                <td className={cell}>{y.recalls === null ? '—' : count(y.recalls)}</td>
                <td className={cell}>{y.complaints === null ? '—' : count(y.complaints)}</td>
                {parts && <td className={cell}>{y.complaintPart ? `${y.complaintPart.part} (${count(y.complaintPart.count)})` : '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-500">
        Counts are not rates: a year that sold more cars, or has been on the road longer, collects more complaints.
        {parts && ' A part is named when it leads that year outright.'}
        {gaps && " A dash means that NHTSA's public data has no figure for that year."}
        {` ${thinNote(thin.filter((year) => o.years.some((y) => y.year === year)))}`}
        {noSize &&
          ` NHTSA lists some of these recalls only under “${noSize}”, without a size. They count here unless their text names other sizes. Complaints without a size are left out, unless their text names this one.`}
      </p>

      {o.named.length > 0 && (
        <>
          <h3>Recalls to ask about on {alone ? 'a used' : 'an older'} {label}</h3>
          <p>
            {chosen(o, { warned, waiting: shares || tooNew.length > 0, these })}{' '}
            {shares && 'The number of vehicles and the share repaired are for the whole recall, other models included. '}
            {tooNew.length > 0 && `${tooNew.length === 1 ? `Recall ${tooNew[0].id} is` : `Recalls ${listText(tooNew.map((c) => c.id))} are`} too new for repair figures. `}
            To see what one car still needs, enter its VIN at <a href={SRC.nhtsaRecalls.href} {...ext}>nhtsa.gov/recalls</a>.
          </p>
          <ul>
            {o.named.map((c) => (
              <RecallItem key={c.id} c={c} cars={`${yearsText(c.years)} ${c.years.length === 1 ? 'model' : 'models'}`} />
            ))}
          </ul>
          {o.others.length > 0 && (
            <details className="my-4">
              <summary className="cursor-pointer py-1 text-sm font-semibold text-blue-700 hover:text-blue-800">
                Show the other {plural(o.others.length, 'recall')} of {span} models
              </summary>
              <div className="not-prose overflow-x-auto my-4">
                <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50 text-slate-500 text-left">
                    <tr>
                      <th scope="col" className={head}>Recall</th>
                      <th scope="col" className={head}>Model years</th>
                      <th scope="col" className={head}>Problem</th>
                      <th scope="col" className={head}>Vehicles</th>
                      <th scope="col" className={head}>Repaired</th>
                      <th scope="col" className={head}>Reported</th>
                    </tr>
                  </thead>
                  <tbody>
                    {o.others.map((c) => (
                      <tr key={c.id} className="border-t border-slate-100 align-top">
                        <td className={cell}>
                          <a href={`https://www.nhtsa.gov/recalls?nhtsaId=${c.id}`} {...ext} className="text-blue-700 underline underline-offset-2">{c.id}</a>
                        </td>
                        <td className={`${cell} min-w-26`}>{yearsText(c.years)}</td>
                        <td className={`${cell} min-w-44`}>{c.title || c.part || '—'}</td>
                        <td className={cell}>{c.vehicles ? count(c.vehicles) : '—'}</td>
                        <td className={cell}>{c.repaired === undefined ? '—' : percent(c.repaired)}</td>
                        <td className={`${cell} whitespace-nowrap`}>{c.date ? shortDate(c.date) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {o.others.some((c) => c.repaired === undefined) && (
                <p className="text-sm text-slate-500">
                  A dash under “Repaired” means that NHTSA gives no figure, as for most recalls from before 2014 and for the newest ones.
                </p>
              )}
            </details>
          )}
        </>
      )}
      {alone && <ComplaintAreas label={label} span={span} areas={o.complaintAreas} total={o.complaints} />}
      <p className="text-sm text-slate-500">
        Source: NHTSA&apos;s recall and complaint data (<a href={SRC.nhtsaApis.href} {...ext}>public APIs</a>), retrieved{' '}
        {formatRevised(MODEL_OLDER_RETRIEVED)}
        {o.names.length > 1 ? `, for these names: ${o.names.join(', ')}.` : '.'}
      </p>
    </>
  );
}
