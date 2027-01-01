import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Search } from 'lucide-react';
import { getBrand, an } from '@/lib/brands';
import { MODEL_MAKES, getModel, getModelMake } from '@/lib/model-catalogue';
import { getStickerModel } from '@/lib/window-stickers';
import { SITE_URL, formatRevised } from '@/lib/site';
import { pageMetadata, NOINDEX_FOLLOW } from '@/lib/seo';
import { SRC } from '@/lib/sources';
import type { ModelNhtsa, NhtsaCampaign, StarRange } from '@/lib/model-nhtsa';
import { MODEL_NHTSA_RETRIEVED, MODEL_NHTSA_YEARS } from '@/lib/model-nhtsa-stats';
import { MODEL_OLDER_RETRIEVED } from '@/lib/model-older-stats';
import {
  modelNhtsa, modelOlder, isIndexed, isRatedYear, overallSummary, shownYears, starsText, yearsText, plural, none, everyYear,
  modelTitle, modelDescription, newerYears, partsByYear, partsSentence, repairsSentence, starsOver, stillNeeded, thePart, topYears,
  thinNote, yearsAtOneAge,
} from '@/lib/model-pages';
import { thinYears } from '@/lib/model-years';
import { modelPageUpdated } from '@/lib/model-index';
import ComplaintAreas from './ComplaintAreas';
import OlderModels from './OlderModels';
import YearsCompared from './YearsCompared';
import { testDriveTips } from '@/lib/test-drive';
import { reportPriceLine } from '@/lib/pricing';
import { listText, percent } from '@/lib/wording';
import { RECALL_RANKING_PATH, RECALL_YEARS, modelsWithMoreRecalls } from '@/lib/recall-facts';
import { FEWEST_RECALLS, RECALL_SUMMARY } from '@/lib/recall-ranking';
import { sampleForVehicle } from '@/lib/sample-reports';
import JsonLd from '@/components/JsonLd';
import RecallItem from '@/components/RecallItem';
import { breadcrumbLd, faqPageLd } from '@/lib/structured-data';
import SearchForm from '@/components/SearchForm';

// Written at build time and served as files, unlike the pages that ask the database: the figures (over 1 MB) stay out of
// the code that runs on Cloudflare's servers, and showing a page costs no computing time there.
export const dynamicParams = false;
export const generateStaticParams = () =>
  MODEL_MAKES.filter((m) => getBrand(m.slug)).flatMap((m) => m.models.map((model) => ({ brand: m.slug, model: model.slug })));

// Model-level VIN history pages nest under /vin-check/[brand]. They exist only
// where the parent brand page (BRANDS) AND the model (model-catalogue.ts)
// both exist, so there are never orphan pages under a missing brand.
//
// Indexing: a model page is indexed (and listed in sitemap.ts) only when it
// carries enough NHTSA data of its own — see qualifies() in
// src/lib/model-index.ts. The rest stay noindex,follow: on a young domain,
// ~200 near-identical templates got "Discovered – currently not indexed".
export async function generateMetadata({
  params,
}: {
  params: Promise<{ brand: string; model: string }>;
}): Promise<Metadata> {
  const { brand, model } = await params;
  const b = getBrand(brand);
  const found = getModel(brand, model);
  if (!b || !found) return { title: 'Not found' };
  const label = `${b.name} ${found.model.name}`;
  const d = modelNhtsa(brand, model);
  const older = modelOlder(brand, model);
  return pageMetadata({
    title: modelTitle(label, d, older),
    description: modelDescription(label, d, older),
    path: `/vin-check/${brand}/${model}`,
    ogAlt: `${label} VIN check`,
    robots: isIndexed(d, older) ? undefined : NOINDEX_FOLLOW,
  });
}

const fmt = (n: number) => n.toLocaleString('en-US');
/** "an overall rating of 5 stars" / "overall ratings from 4 to 5 stars". */
const overallPhrase = (r: StarRange) =>
  r[0] === r[1] ? `an overall rating of ${starsText(r)}` : `overall ratings from ${r[0]} to ${r[1]} stars`;
const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;
const VISIBLE_RECALLS = 10;
/** "concerns the air bags: “…”". NHTSA names no part for a few recalls, and gives a few no words at all. */
const concern = (c: NhtsaCampaign & { title?: string }) => {
  if (c.part) return `concerns ${thePart(c.part)}${c.fault ? `: “${c.fault}”` : '.'}`;
  const words = c.fault || c.title;
  return words ? `is described as “${words}”.` : `is NHTSA recall ${c.id}.`;
};
const recallItem = (c: NhtsaCampaign) => (
  <RecallItem key={c.id} c={c} cars={`${yearsText(c.years)} ${c.years.length === 1 ? 'model' : 'models'}`} />
);

/** NHTSA crash-test ratings, recalls and complaints for the model — server-rendered for crawlers. */
function NhtsaSection({ label, d, olderYears, compared, thin }: { label: string; d: ModelNhtsa; olderYears: string; compared: boolean; thin: number[] }) {
  const repairs = repairsSentence(d);
  const span = newerYears(d);
  const rows = shownYears(d);
  const overall = overallSummary(d);
  const anyRated = d.years.some(isRatedYear);
  const top = d.complaintAreas[0];
  const absent = d.years.filter((y) => !rows.includes(y)).map((y) => y.year);
  const anyNull = rows.some((y) => y.recalls === null || y.complaints === null);
  const ratings = rows.flatMap((y) => [y.overall, y.front, y.side, y.rollover]);
  const notes = [
    anyRated && `Five stars is the highest rating.`,
    ratings.some((r) => r && r[0] !== r[1]) && `A range means that versions of that year (body style, drive or powertrain) scored differently.`,
    anyRated && ratings.some((r) => !r) && `“Not rated” means that NHTSA lists no such rating.`,
    anyRated && `Compare overall and frontal ratings only with vehicles of the same class within 250 pounds.`,
    rows.reduce((n, y) => n + (y.recalls ?? 0), 0) > d.campaigns.length && `One recall can cover several model years.`,
    rows.some((y) => y.complaintPart) && `The small line under the complaints is the part owners named most that year.`,
    anyNull && `A dash means that NHTSA's public data has no figure for that year.`,
    absent.length > 0 && `NHTSA has no ${label} data for ${yearsText(absent)}.`,
    thinNote(thin.filter((year) => rows.some((y) => y.year === year))),
  ].filter(Boolean);
  const moreRecalls = modelsWithMoreRecalls(d.campaigns.length);
  // Next to the others, a model sold in only some of these years would look better than it is.
  const allYears = d.years.every((y) => y.recalls !== null);
  const compare = allYears || (d.campaigns.length > 0 && moreRecalls < RECALL_SUMMARY.newer / 2);
  const unrecalled = FEWEST_RECALLS.filter((m) => m.recalls === 0).length;
  const peak = d.campaigns.length > 2 ? topYears(d, 'recalls') : null;
  const cell = 'px-3 py-2 text-slate-700 whitespace-nowrap';
  const stars = (r: StarRange | null) => <td className={r ? cell : 'px-3 py-2 text-slate-500 whitespace-nowrap'}>{starsText(r)}</td>;
  const warned = d.campaigns.filter((c) => c.doNotDrive || c.parkOutside);
  const others = d.campaigns.filter((c) => !warned.includes(c));
  const warning = [warned.some((c) => c.doNotDrive) && 'do-not-drive', warned.some((c) => c.parkOutside) && 'park-outside'].filter(Boolean).join(' or ');
  const updates = d.campaigns.filter((c) => c.overTheAir).length;

  return (
    <>
      <h2 id="nhtsa-data">
        {label} {anyRated ? 'recalls, complaints and crash-test ratings' : 'recalls and complaints'} ({span})
      </h2>
      <p>
        As of {formatRevised(MODEL_NHTSA_RETRIEVED)}, NHTSA lists <strong>{none(d.campaigns.length, 'recall')}</strong> and{' '}
        <strong>{none(d.complaintsTotal, 'owner complaint')}</strong> for {span} {label} models.{' '}
        {compare && d.campaigns.length > 0 && (
          <>
            {moreRecalls === 0 ? 'No other model' : `${moreRecalls} of the ${RECALL_SUMMARY.newer} models`} we track for {RECALL_YEARS} {moreRecalls > 1 ? 'have' : 'has'} more recalls
            (see the <Link href={RECALL_RANKING_PATH}>most recalled cars</Link>).{' '}
          </>
        )}
        {compare && d.campaigns.length === 0 && (
          <>
            {unrecalled > 1 ? `It is one of ${unrecalled} models` : 'It is the only model'} we track without a recall in any of these years
            (see the <Link href={RECALL_RANKING_PATH}>most recalled cars</Link>).{' '}
          </>
        )}
        {peak && `The ${listText(peak.years.map(String))} model ${peak.years.length > 1 ? 'years have' : 'year has'} the most, ${peak.most}${peak.years.length > 1 ? ' each' : ''}. `}
        {overall ? (
          <>In its 5-Star Safety Ratings, the versions NHTSA rated for {yearsText(overall.years)} received <strong>{overallPhrase(overall.range)}</strong>.</>
        ) : anyRated ? (
          <>NHTSA rated some versions in individual crash tests but gave them no overall rating.</>
        ) : (
          <>NHTSA&apos;s 5-Star Safety Ratings list no rated {label} for these years.</>
        )}{' '}
        {top && (
          <>Owners complain most about <strong>{thePart(top.part)}</strong> ({plural(top.count, 'complaint')}).</>
        )}{' '}
        To see whether one car still has an open recall, enter its VIN at{' '}
        <a href={SRC.nhtsaRecalls.href} {...ext}>nhtsa.gov/recalls</a>.
        {olderYears && <> For an older car, see the <a href="#older-models">{olderYears} models</a>.</>}
        {compared && <> Further down, <a href="#years-compared">the model years are compared</a>.</>}
      </p>

      {rows.length > 0 && (
        <div className="not-prose overflow-x-auto my-6">
          <table className="w-full text-sm border border-slate-200 rounded-xl overflow-hidden">
            <caption className="sr-only">
              NHTSA {anyRated ? 'crash-test ratings, ' : ''}recalls and owner complaints for the {label}, by model year
            </caption>
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold">Model year</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Recalls</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">Owner complaints</th>
                {anyRated && (
                  <>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Overall rating</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Frontal crash</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Side crash</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Rollover</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((y) => (
                <tr key={y.year} className="border-t border-slate-100 align-top">
                  <th scope="row" className="px-3 py-2 font-semibold text-slate-900 text-left">{y.year}</th>
                  <td className={cell}>{y.recalls === null ? '—' : fmt(y.recalls)}</td>
                  <td className={cell}>
                    {y.complaints === null ? '—' : fmt(y.complaints)}
                    {y.complaintPart && (
                      <span className="block min-w-32 whitespace-normal text-xs text-slate-500">
                        {y.complaintPart.part}: {fmt(y.complaintPart.count)}
                      </span>
                    )}
                  </td>
                  {anyRated && (
                    <>
                      {stars(y.overall)}
                      {stars(y.front)}
                      {stars(y.side)}
                      {stars(y.rollover)}
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {notes.length > 0 && <p className="text-sm text-slate-500">{notes.join(' ')}</p>}

      {d.campaigns.length > 0 && (
        <>
          <h3>What was recalled on the {label}</h3>
          <p>
            {partsSentence(d)}{' '}
            {updates > 0 && `${updates} of the ${plural(d.campaigns.length, 'recall')} ${updates === 1 ? 'is' : 'are'} fixed by an over-the-air software update. `}
            Each recall covers only some of the cars of those years. The descriptions are NHTSA&apos;s own words; the number of
            vehicles and the share repaired are for the whole recall, other models and model years included.
          </p>
          <p>
            The repair is free (
            <a href={SRC.recallFree.href} {...ext}>49 U.S.C. § 30120</a>), but <Link href="/recalls">a used car can be sold
            without it</Link>. {repairs}
          </p>
          {warned.length > 0 && (
            <div className="not-prose my-6 rounded-xl border border-red-200 bg-red-50/60 px-5 py-4">
              <p className="font-bold text-slate-900">
                {plural(warned.length, 'recall')} with a {warning} warning
              </p>
              <ul className="mt-3 space-y-3 text-slate-700">
                {warned.map(recallItem)}
              </ul>
            </div>
          )}
          {[others.slice(0, VISIBLE_RECALLS), others.slice(VISIBLE_RECALLS)].map((list, part) => {
            if (!list.length) return null;
            const items = <ul>{list.map(recallItem)}</ul>;
            return part === 0 ? (
              <div key={part}>
                <p>{warned.length > 0 ? 'The other recalls, newest first:' : 'Newest first:'}</p>
                {items}
              </div>
            ) : (
              <details key={part} className="my-4">
                <summary className="cursor-pointer py-1 text-sm font-semibold text-blue-700 hover:text-blue-800">
                  Show {plural(list.length, 'older recall')}
                </summary>
                {items}
              </details>
            );
          })}
        </>
      )}

      <ComplaintAreas label={label} span={span} areas={d.complaintAreas} total={d.complaintsTotal} />

      <p className="text-sm text-slate-500">
        Source: NHTSA&apos;s <a href={SRC.nhtsaRatings.href} {...ext}>5-Star Safety Ratings</a>, recall and complaint data (
        <a href={SRC.nhtsaApis.href} {...ext}>public APIs</a>), retrieved {formatRevised(MODEL_NHTSA_RETRIEVED)}.{' '}
        {d.names.length > 1
          ? `NHTSA files the ${label} under ${d.names.length} names, all counted here: ${d.names.join(', ')}.`
          : d.names.length === 1
            ? `The figures cover NHTSA's records for the name “${d.names[0]}”.`
            : ''}
      </p>
    </>
  );
}

export default async function ModelVinCheckPage({
  params,
}: {
  params: Promise<{ brand: string; model: string }>;
}) {
  const { brand, model } = await params;
  const b = getBrand(brand);
  const make = getModelMake(brand);
  const found = getModel(brand, model);
  if (!b || !make || !found) notFound();

  const label = `${b.name} ${found.model.name}`;
  const url = `${SITE_URL}/vin-check/${brand}/${model}`;
  const siblings = make.models.filter((m) => m.slug !== found.model.slug);
  const sample = sampleForVehicle(b.name, found.model.name);
  const d = modelNhtsa(brand, model);
  const older = modelOlder(brand, model);
  const { first } = MODEL_NHTSA_YEARS;
  const retrieved = formatRevised(MODEL_NHTSA_RETRIEVED);
  // Any figure at all is shown; whether the page is indexed is decided in generateMetadata().
  const hasData = !!d && (d.campaigns.length > 0 || d.complaintsTotal > 0 || d.years.some(isRatedYear));
  const span = d && hasData ? newerYears(d) : '';
  const years = everyYear(d, older);
  const compared = yearsAtOneAge(years);
  const thin = thinYears(years.years);
  const peak = (d?.campaigns.length ?? 0) + (older?.recalls ?? 0) > 2 ? topYears(years, 'recalls') : null;
  const olderYears = older ? yearsText(older.years.map((y) => y.year)) : '';
  // What to look at on a test drive: the parts owners name most, over all model years.
  const named = new Map<string, number>();
  for (const a of [...(d?.complaintAreas ?? []), ...(older?.complaintAreas ?? [])]) named.set(a.part, (named.get(a.part) ?? 0) + a.count);
  const tips = testDriveTips([...named].sort((a, b) => b[1] - a[1]).map(([part]) => ({ part })));
  // Recalls with their older model years too: each of the two lists holds only the years it is about.
  const before = new Map([...(older?.named ?? []), ...(older?.others ?? [])].map((c) => [c.id, c.years]));
  const everyRecall: NhtsaCampaign[] = [
    ...(d?.campaigns ?? []).map((c) => ({ ...c, years: [...(before.get(c.id) ?? []), ...c.years] })),
    ...(older?.named ?? []).filter((c) => !d?.campaigns.some((x) => x.id === c.id)),
  ];
  // Recalls that many cars still need: of the newer models those with the fewest repairs, then the one of older models with the most cars waiting.
  const open = stillNeeded({ campaigns: everyRecall });
  const newer = open.filter((c) => c.years.some((y) => y >= first));
  const waiting = (c: NhtsaCampaign) => (c.vehicles ?? 0) * (100 - (c.repaired ?? 100));
  const oldest = open.filter((c) => !newer.includes(c)).sort((x, y) => waiting(y) - waiting(x)).slice(0, 1);
  const needed = [...newer.slice(0, oldest.length ? 1 : 2), ...oldest];

  // FAQ answers come from the same data the page shows (and feed FAQPage JSON-LD).
  const faq: { q: string; a: string }[] = [];
  if (d && (hasData || older)) {
    // A model that is no longer sold has only the older years: then the answers are about those.
    const list = hasData ? d.campaigns : [...older!.named, ...older!.others].sort((x, y) => y.date.localeCompare(x.date));
    const [newest] = list as (NhtsaCampaign | undefined)[];
    const about = `${hasData ? span : olderYears} ${label} models (as of ${hasData ? retrieved : formatRevised(MODEL_OLDER_RETRIEVED)})`;
    const olderToo = older && hasData ? ` For ${olderYears} models, it lists ${none(older.recalls, 'recall')}${newest ? '' : ' so far'}.` : '';
    faq.push({
      q: `How many recalls does the ${label} have?`,
      a: newest
        ? `NHTSA lists ${plural(list.length, 'recall')} for ${about}. The ${list.length > 1 ? 'newest' : 'recall'}${newest.date ? `, reported on ${formatRevised(newest.date)},` : ''} ${concern(newest)}${olderToo}`
        : `NHTSA lists no recalls for ${about}.${olderToo} That can change, so enter the VIN of the car you want at nhtsa.gov/recalls before you buy.`,
    });
    if (peak) {
      const two = peak.years.length > 1;
      faq.push({
        q: `Which ${label} model year has the most recalls?`,
        a: `${two ? `${listText(peak.years.map(String))}, with ${peak.most} recalls each` : `${peak.years[0]}, with ${plural(peak.most, 'recall')}`}, ahead of ${peak.rest}. For one car, what counts is whether its own recalls were repaired.`,
      });
    }
    if (needed.length) {
      faq.push({
        q: `Which ${label} recalls are often left unrepaired?`,
        a: `${open.length > 2 ? 'Several stand out, for example: ' : ''}${needed
          .map((c) => `Recall ${c.id} (${yearsText(c.years)} models), with ${percent(c.repaired)} of its ${plural(c.vehicles ?? 0, 'vehicle')} repaired by the maker's latest report to NHTSA${c.fault ? `: “${c.fault}”` : '.'}`)
          .join(' ')} ${needed.length > 1 ? 'Each share is' : 'The share is'} for the whole recall, which can include other models. To see whether one car still needs a repair, enter its VIN at nhtsa.gov/recalls.`,
      });
    }
    const worst = topYears(years, 'complaints');
    const allComplaints = years.years.reduce((n, y) => n + (y.complaints ?? 0), 0);
    if (compared) {
      const { top, part } = compared;
      const two = top.years.length > 1;
      const total = worst && worst.years.join() !== top.years.join()
        ? ` Counting every complaint so far, ${listText(worst.years.map(String))} ${worst.years.length > 1 ? 'have' : 'has'} the most (${fmt(worst.most)}${worst.years.length > 1 ? ' each' : ''}), but older cars have had more time to collect them.`
        : '';
      faq.unshift({
        q: `Which ${label} years should you avoid?`,
        a: `Compared at the same age, owners complained most about the ${listText(top.years.map(String))} models: ${fmt(top.most)} complaints${two ? ' each' : ''} to NHTSA by the end of the second year after the model year, ahead of ${top.rest}.${part ? ` They named ${thePart(part.part)} most.` : ''}${total} NHTSA names no years to avoid, and a year that sold more cars collects more complaints. So take this as a reason to look closer, and judge the one car by its condition and its records.`,
      });
    } else if (older && worst && allComplaints >= 50) {
      const lead = years.years.find((y) => y.year === worst.years[0])?.complaintPart;
      faq.push({
        q: `Which ${label} model years have the most complaints?`,
        a: `${worst.years.length > 1 ? `${listText(worst.years.map(String))}, with ${fmt(worst.most)} owner complaints each` : `${worst.years[0]}, with ${fmt(worst.most)} owner complaints`} on file with NHTSA, ahead of ${worst.rest}.${lead && worst.years.length === 1 ? ` The part named most for ${worst.years[0]} is ${thePart(lead.part)} (${plural(lead.count, 'complaint')}).` : ''} A year that sold more cars, or has been on the road longer, collects more complaints, so these counts are not rates.`,
      });
    }
    const stop = everyRecall.filter((c) => c.doNotDrive);
    const park = everyRecall.filter((c) => c.parkOutside);
    const say = (list: NhtsaCampaign[]) =>
      `${list.length > 2 ? `${list.length} recalls carry this warning, for example: ` : ''}${list
        .slice(0, 2)
        .map((c) => `Recall ${c.id} (${yearsText(c.years)} models)${c.fault ? `: “${c.fault}”` : '.'}`)
        .join(' ')} Enter the VIN at nhtsa.gov/recalls: if ${list.length > 1 ? 'one of these recalls' : 'this recall'} is still open on the car,`;
    if (stop.length) {
      faq.push({
        q: `Is there a do-not-drive warning for the ${label}?`,
        a: `Yes, for some cars. ${say(stop)} don't drive it before it is repaired.`,
      });
    }
    if (park.length) {
      faq.push({
        q: `Do I have to park ${an(label)} ${label} outside because of a recall?`,
        a: `Some cars, yes, because of a fire risk. ${say(park)} park it outside and away from buildings until it is repaired.`,
      });
    }
    const told = hasData ? { areas: d.complaintAreas, total: d.complaintsTotal, span, years: d } : { areas: older!.complaintAreas, total: older!.complaints, span: olderYears, years: older! };
    const [most, ...others] = told.areas.slice(0, 3);
    if (most && told.total >= 10) {
      const year = older ? null : topYears(d, 'complaints'); // with older cars, the question above says it for all years
      const byYear = partsByYear(told.years);
      const before = hasData && older && older.complaintAreas[0]?.count > 2 ? older.complaintAreas[0] : null;
      const olderToo = before
        ? ` For ${olderYears} models, it is ${before.part === most.part ? 'the same' : thePart(before.part)} (${fmt(before.count)} of ${plural(older!.complaints, 'complaint')}).`
        : '';
      const next = others.filter((a) => a.count > 1).map((a) => `${thePart(a.part)} (${fmt(a.count)})`);
      faq.push({
        q: `What do ${label} owners complain about most?`,
        a: `${thePart(most.part).replace(/^t/, 'T')}, named in ${fmt(most.count)} of the ${plural(told.total, 'complaint')} that owners filed with NHTSA about ${told.span} models${next.length ? `, followed by ${listText(next)}` : ''}.${olderToo} ${year && year.years.length === 1 ? `The ${year.years[0]} model year has the most complaints (${fmt(year.most)}). ` : ''}${byYear && `${byYear} `}These are owners' reports, not confirmed defects.`,
      });
    }
    const overall = overallSummary(d);
    if (overall) {
      const rated = d.years.filter((y) => y.overall);
      const same = rated.every((y) => starsText(y.overall) === starsText(rated[0].overall));
      const tests = ([['front', 'in the frontal crash test'], ['side', 'in the side crash test'], ['rollover', 'for rollover resistance']] as const)
        .map(([kind, name]) => [starsOver(d, kind), name])
        .filter(([stars]) => stars)
        .map(([stars, name]) => `${stars} ${name}`);
      faq.push({
        q: `What safety rating did NHTSA give the ${label}?`,
        a: `${same ? `The versions NHTSA rated for ${yearsText(overall.years)} have ${overallPhrase(overall.range)}.` : `NHTSA's overall ratings by model year: ${rated.map((y) => `${y.year}: ${starsText(y.overall)}`).join('; ')}.`}${tests.length ? ` The rated versions got ${listText(tests)}.` : ''}`,
      });
    }
  } else {
    faq.push({
      q: `Where do I find the VIN on ${an(label)} ${label}?`,
      a: `On the driver's side of the dashboard, seen through the windshield, on the label in the driver's door opening, and on the title and registration. It has 17 characters.`,
    });
  }
  faq.push({
    q: `Is the ${label} VIN check free?`,
    a: `The preview is: it confirms the year, make and model. The full report costs ${reportPriceLine('short')}.`,
  });

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': url,
      name: modelTitle(label, d, older),
      url,
      description: modelDescription(label, d, older),
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@type': 'Brand', name: b.name },
      ...(hasData || older
        ? {
            dateModified: modelPageUpdated(brand, model),
            citation: [SRC.nhtsaRatings.href, SRC.nhtsaRecalls.href, SRC.nhtsaApis.href],
          }
        : {}),
    },
    breadcrumbLd([
      { name: 'Home', url: SITE_URL },
      { name: 'VIN Check by Brand', url: `${SITE_URL}/vin-check` },
      { name: b.name, url: `${SITE_URL}/vin-check/${brand}` },
      { name: found.model.name, url },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `${label} Vehicle History Report`,
      serviceType: `${label} VIN check`,
      provider: { '@id': `${SITE_URL}/#organization` },
      areaServed: { '@type': 'Country', name: 'United States' },
    },
    faqPageLd(faq),
  ];

  return (
    <main className="min-h-screen bg-slate-50">
      <JsonLd data={schema} />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 pt-12 sm:pt-16 pb-20 px-4 sm:px-6 lg:px-8">
        <div aria-hidden="true" className="animate-float pointer-events-none absolute -top-40 left-1/2 w-[600px] h-[400px] rounded-full bg-blue-600/20 blur-3xl" />
        <div className="relative max-w-3xl mx-auto text-center">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-blue-200/70">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/vin-check" className="hover:text-white">VIN check</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href={`/vin-check/${brand}`} prefetch={false} className="hover:text-white">{b.name}</Link></li>
              <li aria-hidden="true">/</li>
              <li className="text-blue-100 font-medium">{found.model.name}</li>
            </ol>
          </nav>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-5 leading-tight">
            {label} <span className="bg-gradient-to-r from-blue-400 to-sky-300 bg-clip-text text-transparent">VIN check</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 mb-8 max-w-2xl mx-auto">
            Decode any {label} VIN and check title brands, salvage &amp; flood history, theft, liens, recalls, and odometer readings.
          </p>
          <SearchForm />
          <p className="mt-5 text-sm text-slate-400">Free preview · Full report online · All 50 states</p>
        </div>
      </section>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 prose-content">
        {d && hasData && <NhtsaSection label={label} d={d} olderYears={olderYears} compared={!!compared} thin={thin} />}
        {older && <OlderModels label={label} o={older} alone={!hasData} thin={thin} />}
        {compared && <YearsCompared label={label} compared={compared} />}

        <h2>What to check on a used {label}</h2>
        <ul>
          <li>
            <strong>Recall repairs.</strong>{' '}
            {peak ? `The ${listText(peak.years.map(String))} models have up to ${plural(peak.most, 'recall')}. ` : ''}
            NHTSA&apos;s <a href={SRC.nhtsaRecalls.href} {...ext}>free VIN search</a> shows the ones still open on the car in front
            of you. Ask the seller to have them repaired before you buy.
            {needed.length > 0 &&
              ` Many cars still need the ${needed.length === 1 ? 'repair for recall' : 'repairs for recalls'} ${listText(needed.map((c) => `${c.id} (${c.part ? `${thePart(c.part).slice(4)}, ` : ''}${percent(c.repaired)} repaired)`))}.`}
          </li>
          {tips.map((a) => (
            <li key={a.part}>
              <strong>{a.part}.</strong> {a.tip}
            </li>
          ))}
          <li>
            <strong>Title, damage and mileage.</strong> A test drive doesn&apos;t show them; a report on the VIN does:{' '}
            <Link href="/salvage-check">salvage</Link> and <Link href="/flood-damage-check">flood</Link> titles from{' '}
            <a href={SRC.nmvtis.href} {...ext}>NMVTIS</a>, damage and photos from salvage auctions,{' '}
            <Link href="/odometer-check">odometer readings</Link> by date, and <Link href="/stolen-vehicle-check">theft</Link> and{' '}
            <Link href="/lien-check">lien</Link> records, when on file.
          </li>
        </ul>
        <p>
          {sample && (
            <>To see such a report first, open our <Link href={`/report/${sample.vin}`}>sample report of a {sample.title}</Link> (made-up data). </>
          )}
          Looking for the original price and options? See what{' '}
          {getStickerModel(brand, model) ? (
            <>{an(label)} <Link href={`/window-sticker/${brand}/${model}`}>{label} window sticker</Link></>
          ) : (
            <>{an(b.name)} <Link href={`/window-sticker/${brand}`}>{b.name} window sticker</Link></>
          )}{' '}
          shows (lookup by VIN is launching soon).
        </p>
      </article>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl font-extrabold text-slate-900 mb-8">Questions about the {label}</h2>
        <div className="space-y-3">
          {faq.map(({ q, a }) => (
            <details key={q} className="group bg-white rounded-2xl border border-slate-100 open:shadow-md transition-all">
              <summary className="flex items-center justify-between cursor-pointer list-none px-6 py-4 font-bold text-slate-900">
                {q}
                <span className="ml-4 text-blue-600 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden="true">+</span>
              </summary>
              <p className="px-6 pb-5 text-slate-500 leading-relaxed">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Sibling models */}
      <section className="bg-white border-t border-slate-100 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-6">Other {b.name} models</h2>
          <div className="flex flex-wrap gap-2.5">
            {siblings.map((m) => (
              <Link
                key={m.slug}
                href={`/vin-check/${brand}/${m.slug}`}
                prefetch={false}
                className="text-sm font-medium bg-slate-50 border border-slate-200 hover:border-blue-300 hover:text-blue-600 text-slate-600 px-4 py-2 rounded-full transition-colors"
              >
                {b.name} {m.name}
              </Link>
            ))}
            <Link href={`/vin-check/${brand}`} prefetch={false} className="text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-full transition-colors">
              All {b.name} models →
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 py-14 px-4 text-center">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">Run your {label} VIN now</h2>
        <p className="text-blue-100 mb-6">Free preview · full report online right after checkout.</p>
        <Link href="/#vin-search" className="inline-flex items-center gap-2 bg-white text-blue-700 font-bold px-7 py-3.5 rounded-full hover:scale-105 active:scale-100 transition-transform">
          <Search className="w-4 h-4" aria-hidden="true" /> Check {an(label)} {label} VIN
        </Link>
      </section>
    </main>
  );
}
