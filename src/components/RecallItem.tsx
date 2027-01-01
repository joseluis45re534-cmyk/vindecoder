import { formatRevised } from '@/lib/site';
import { percent, plural } from '@/lib/wording';

/** One NHTSA recall, as the model and brand pages show it (NhtsaCampaign and BrandRecall both fit). */
export interface RecallFacts {
  id: string;
  /** Report received date, YYYY-MM-DD. */
  date: string;
  part: string;
  /** What is wrong, in NHTSA's words; '' when its text doesn't say. */
  fault: string;
  /** Vehicles in the whole recall, over all its models and years. */
  vehicles?: number;
  /** Percent of them repaired, as the maker last reported it to NHTSA. */
  repaired?: number;
  /** Filed by a company other than the maker. */
  by?: string;
  doNotDrive?: boolean;
  parkOutside?: boolean;
  overTheAir?: boolean;
}

/** A list item: the part, what is wrong, and below it which cars it concerns (`cars`, e.g. "2021–2022 models"). */
export default function RecallItem({ c, cars }: { c: RecallFacts; cars: string }) {
  return (
    <li>
      <strong>{c.part || 'Part not listed'}:</strong> {c.fault || 'NHTSA gives no description.'}
      {c.doNotDrive && <span className="font-bold text-red-700"> Do not drive until repaired.</span>}
      {c.parkOutside && <span className="font-bold text-red-700"> Park outside until repaired (fire risk).</span>}
      <span className="block pt-0.5 pb-2 text-sm text-slate-600">
        {cars}
        {c.vehicles ? ` · ${plural(c.vehicles, 'vehicle')}` : ''}
        {c.repaired !== undefined && `${c.vehicles ? ', ' : ' · '}${percent(c.repaired)} repaired`}
        {c.date && ` · reported ${formatRevised(c.date)}`} · NHTSA number{' '}
        <a
          href={`https://www.nhtsa.gov/recalls?nhtsaId=${c.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-700 underline underline-offset-2"
        >
          {c.id}
        </a>
        {c.by && ` · filed by ${c.by}`}
        {c.overTheAir && ' · fixed by an over-the-air update'}
      </span>
    </li>
  );
}
