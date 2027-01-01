import Link from 'next/link';
import { Bar, Table, cell, head } from '@/components/problems/Table';
import { thinNote, type YearsAtOneAge } from '@/lib/model-pages';
import { YEARS_COMPARED } from '@/lib/model-years-stats';
import { count, listText, plural, thePart, yearsText } from '@/lib/wording';
import { YEARS_PATH } from '@/lib/years-to-avoid';

/** People search for "… years to avoid". NHTSA's data names none, but it shows about which model years owners complained most while the
 *  cars were equally old. The counts come with what they can't show: how many cars were sold, and whether the reports are right. */
export default function YearsCompared({ label, compared }: { label: string; compared: YearsAtOneAge }) {
  const { years, top, thin, tooNew, part, partSoFar } = compared;
  const [first] = top.years;
  return (
    <>
      <h2 id="years-compared">{label} years to avoid: what owners&apos; complaints show</h2>
      <p>
        Owners complained most about the <strong>{listText(top.years.map(String))}</strong> models:{' '}
        <strong>{count(top.most)} complaints</strong>{top.years.length > 1 && ' each'} by the end of the second year after the model
        year, ahead of {top.rest}. Counting only these first years compares cars of the same age; older cars have had more time to
        collect complaints.
        {part && ` On the ${first} models, they named ${thePart(part.part)} most in those years (${count(part.count)} of ${count(top.most)}).`}
        {partSoFar && ` In all ${plural(partSoFar.of, 'complaint')} about the ${first} models so far, ${part ? `it is ${thePart(partSoFar.part)}` : `they named ${thePart(partSoFar.part)} most`} (${count(partSoFar.count)}).`}
      </p>
      <p>
        NHTSA itself names no model years to avoid, and the condition of one car matters more than its year. Use the list to see
        where to look more closely. For other cars, see the <Link href={YEARS_PATH} prefetch={false}>years to avoid for{' '}
        {YEARS_COMPARED.models} models</Link>.
      </p>
      <div className="not-prose">
        <Table
          caption={`Owner complaints about the ${label} in the first three years of each model year`}
          columns={
            <>
              <th scope="col" className={head}>Model year</th>
              <th scope="col" className={head}>Complaints in its first three years</th>
            </>
          }
        >
          {[...years].reverse().map((y) => (
            <tr key={y.year} className="border-t border-slate-100">
              <th scope="row" className="px-3 py-2.5 text-left align-top font-semibold text-slate-900">{y.year}</th>
              <td className={`${cell} w-2/3 sm:w-3/4`}><Bar value={y.early} max={top.most} /></td>
            </tr>
          ))}
        </Table>
      </div>
      <p className="text-sm text-slate-500">
        For a {first} car, that is until December {first + 2}.{' '}
        {tooNew.length > 0 && `The ${yearsText(tooNew)} models are too new for this comparison. `}
        {thin.length > 0 && `The ${yearsText(thin)} models are left out. ${thinNote(thin)} `}
        The counts don&apos;t say how many cars were sold: a year with few sales has few complaints too. They are owners&apos;
        reports that NHTSA hasn&apos;t confirmed.
      </p>
    </>
  );
}
