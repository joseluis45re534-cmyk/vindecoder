import Link from 'next/link';
import { ProblemArticlePage, problemMetadata } from '@/components/problems/ProblemArticlePage';
import { NoteTable, Table, cell, ext, head, rowHead } from '@/components/problems/Table';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import {
  HAIL_TEXT, RULES_BY_LINE, RULES_CHECKED, RULES_DECIDED, RULES_NO_INSURER, RULES_SUM, RULES_WITH_AGE, STATE_RULES, SUM_TEXT, lineText,
  ruleAnchor, ruleOf, type StateRule,
} from '@/lib/total-loss-rules';

export const runtime = 'edge';
export const metadata = problemMetadata('total-loss-threshold-by-state');

/** Links that lead to the states' rows in the long table: "Iowa, Oklahoma, Wisconsin". */
const States = ({ rules, withLine }: { rules: readonly StateRule[]; withLine?: boolean }) => (
  <>
    {rules.map((r, i) => (
      <span key={r.state}>
        {i > 0 && ', '}
        <a href={`#${ruleAnchor(r)}`} className="text-blue-700 underline underline-offset-2 hover:text-blue-900">{r.state}</a>
        {withLine && ` (${r.line}%)`}
      </span>
    ))}
  </>
);

const virginia = ruleOf('Virginia').source;

export default function Page() {
  return (
    <ProblemArticlePage slug="total-loss-threshold-by-state">
      <div className="prose-content">
        <h2>Which states use which percentage?</h2>
        <p>
          The percentage compares the repair bill with what the car was worth, in most states just before the damage. Choose a state to go
          to its rule.
        </p>
      </div>
      <Table
        caption="States by the share of a car's value at which repairs make it a salvage vehicle"
        columns={
          <>
            <th scope="col" className={`${head} w-1/3`}>Repairs cost</th>
            <th scope="col" className={head}>States</th>
          </>
        }
      >
        {RULES_BY_LINE.map((g) => (
          <tr key={g.line} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>{g.line}% of the value</th>
            <td className={cell}><States rules={g.rules} /></td>
          </tr>
        ))}
        <tr className="border-t border-slate-100">
          <th scope="row" className={rowHead}>A percentage only when no insurer pays</th>
          <td className={cell}><States rules={RULES_NO_INSURER} withLine /></td>
        </tr>
        <tr className="border-t border-slate-100">
          <th scope="row" className={rowHead}>{SUM_TEXT}</th>
          <td className={cell}><States rules={RULES_SUM} /></td>
        </tr>
        <tr className="border-t border-slate-100">
          <th scope="row" className={rowHead}>No percentage: the insurer or the owner decides</th>
          <td className={cell}><States rules={RULES_DECIDED} /></td>
        </tr>
      </Table>
      <div className="prose-content">
        <div className="callout">
          <p>
            <strong>New since November 2026:</strong> Oklahoma raised its line from 60% to 70%. Older lists may still show 60%.
          </p>
        </div>

        <h2>Total loss rules for all 50 states and DC</h2>
        <p>
          Where the table shows a percentage, a damaged car becomes a salvage vehicle when the repairs cost that share of its value. Each
          state&apos;s name leads to its law or to its motor vehicle agency. We checked all of them on {formatRevised(RULES_CHECKED)}.
        </p>
      </div>
      <NoteTable
        caption="When a damaged car is a salvage vehicle, for all 50 states and DC"
        columns={['State', 'Repairs cost', 'Good to know']}
        rows={STATE_RULES.map((r) => ({
          id: ruleAnchor(r),
          name: <a href={r.source.href} {...ext} className="text-blue-700 underline underline-offset-2 hover:text-blue-900">{r.state}</a>,
          value: (
            <>
              {r.line ? <span className="font-semibold text-slate-900">{lineText(r)}</span> : r.sum ? SUM_TEXT : 'No percentage'}
              {r.noInsurer && <span className="mt-0.5 block text-xs text-slate-500">only when no insurer pays</span>}
            </>
          ),
          note: r.note,
        }))}
      />
      <div className="prose-content">
        <p className="text-sm text-slate-500">
          “More than” and “or more” are the laws&apos; own words: at exactly 75%, a car is a salvage vehicle in Alabama, but not in New
          York. States don&apos;t all measure the value the same way. Some take the retail price, others the market value or the cash value.
          Laws change, and this is general information, not legal advice. Before you decide anything about your own car, ask your
          state&apos;s <a href={SRC.usaDmv.href} {...ext}>motor vehicle agency</a>. Did your state change its rule?{' '}
          <Link href="/contact">Tell us</Link>.
        </p>

        <h2>Why do insurers total a car below the line?</h2>
        <p>
          The state&apos;s line says when a car needs a salvage title. The insurer does a sum of its own. It adds what the wreck still brings
          to the repair bill, and compares the total with what the car was worth. NMVTIS, the national title database, uses{' '}
          <a href={SRC.salvageDef.href} {...ext}>the same sum</a>, and so does <a href={virginia.href} {...ext}>Virginia&apos;s law</a>.
          Texas&apos;s insurance department says that some insurers total a car{' '}
          <a href={SRC.txTotaled.href} {...ext}>even when the repairs cost less than its value</a>.
        </p>
        <div className="callout">
          <p>
            <strong>Example (made-up numbers):</strong> a car was worth $10,000, and the repairs cost $7,200. That is 72%, so it is under the
            line in Alabama, Missouri, and Texas. But a buyer pays $3,000 for the wreck. Together that makes $10,200, more than the car was
            worth, so paying it out is cheaper for the insurer.
          </p>
        </div>

        <h2>Which damage isn&apos;t counted?</h2>
        <ul>
          <li><strong>Hail.</strong> {HAIL_TEXT}</li>
          <li>
            <strong>Air bags.</strong> Kentucky and Missouri don&apos;t count what it costs to put them back in. So a car can stay under the
            line there and pass it with the same damage in another state.
          </li>
          <li>
            <strong>Paint, glass, and sales tax.</strong> Nevada and Texas leave out paint, North Dakota leaves out glass, and Missouri and
            Texas leave out sales tax.
          </li>
        </ul>

        <h2>What does this mean when you buy a used car?</h2>
        <ul>
          <li>
            <strong>The title depends on the state.</strong> When the repairs cost 72% of a newer car&apos;s value, it is a salvage vehicle
            in Nevada or Oklahoma. In Alabama, Missouri, or Texas the same damage is below the line.
          </li>
          <li>
            <strong>Older cars fall through.</strong> In {RULES_WITH_AGE.length} states the rule stops at a certain age, for all cars or for
            most. That is one reason{' '}
            <Link href="/most-totaled-cars">why a totaled car can have a clean title</Link>.
          </li>
          <li>
            <strong>So look at more than the title.</strong> A <Link href="/salvage-check">salvage title check</Link> looks for brands from
            any state, for total losses that insurers reported, and for salvage-auction listings with the damage they name.
          </li>
          <li>
            <strong>Ask for the repair bills.</strong> They show how close the car came to the line, and who repaired it. Then have a mechanic
            you choose inspect it.
          </li>
        </ul>
      </div>
    </ProblemArticlePage>
  );
}
