import { plural } from '@/lib/wording';

/** The parts owners name most in their complaints to NHTSA, over all the model years of `span`. */
export default function ComplaintAreas({ label, span, areas, total }: {
  label: string;
  span: string;
  areas: { part: string; count: number }[];
  total: number;
}) {
  if (!areas.length) return null;
  return (
    <>
      <h3>What {label} owners complain about most</h3>
      <p>
        Owners filed {plural(total, 'complaint')} with NHTSA about {span} models. They name these parts most often (one complaint
        can name several):
      </p>
      <ul>
        {areas.map((a) => (
          <li key={a.part}>
            <strong>{a.part}</strong>: {plural(a.count, 'complaint')}
            {total >= 50 && ` (${Math.round((100 * a.count) / total)}%)`}
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-500">
        These are owners&apos; reports, not confirmed defects, and a model with more cars on the road collects more of them. Each
        complaint counts only for the car its owner named, because NHTSA&apos;s search also returns complaints about similar cars.
      </p>
    </>
  );
}
