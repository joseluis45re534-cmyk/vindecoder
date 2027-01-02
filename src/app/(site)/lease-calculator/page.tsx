import type { Metadata } from 'next';
import Link from 'next/link';
import CalculatorPage from '@/components/calculators/CalculatorPage';
import LeaseCalculator from '@/components/calculators/LeaseCalculator';
import NumberTable from '@/components/calculators/NumberTable';
import { LEASE_START, leasePayment, moneyFactorApr, usd0, usd2, type Lease } from '@/lib/calculators';
import { LAST_MILEAGE_YEAR, MILEAGE_PATH, allCars, yearlyMiles } from '@/lib/mileage';
import { pageMetadata } from '@/lib/seo';
import { SRC } from '@/lib/sources';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'Car Lease Calculator: Monthly Lease Payment',
  description:
    'Free car lease calculator. Enter MSRP, negotiated price, residual, money factor, and term to estimate your monthly lease payment and total cost.',
  path: '/lease-calculator',
});

// The example is what the calculator shows before you touch it.
const e = LEASE_START;
const r = leasePayment(e);
const FACTORS = [0.0005, 0.001, 0.0015, 0.002, 0.0025, 0.003, 0.004];
const CHANGES: [string, Partial<Lease>][] = [
  [`Price ${usd0.format(1000)} lower`, { price: e.price - 1000 }],
  [`Residual ${e.residualPct + 5}% instead of ${e.residualPct}%`, { residualPct: e.residualPct + 5 }],
  [`Money factor 0.0025 instead of ${e.moneyFactor}`, { moneyFactor: 0.0025 }],
  [`Nothing down instead of ${usd0.format(e.down)}`, { down: 0 }],
];
const aprText = (factor: number) => `${moneyFactorApr(factor).toFixed(1)}%`;
const difference = (n: number) => `${n < 0 ? '−' : '+'}${usd0.format(Math.abs(n))}`;

const answer =
  `A lease payment covers the value the car loses while you drive it, plus a rent charge that works like interest, plus tax. For a ${usd0.format(e.msrp)} car at a negotiated ${usd0.format(e.price)}, ` +
  `with ${usd0.format(e.down)} down, a ${e.residualPct}% residual, and a money factor of ${e.moneyFactor}, a ${e.months}-month lease costs ${usd2.format(r.base)} a month, ` +
  `or ${usd2.format(r.monthly)} with ${e.taxPct}% sales tax.`;

const faq = [
  { q: 'How is a lease payment calculated?', a: 'A lease payment has two parts: the depreciation fee (the negotiated price minus the down payment and the residual value, divided by the months) and the rent charge (the price after the down payment plus the residual value, times the money factor). Sales tax is then added.' },
  { q: 'What is a money factor?', a: `The money factor sets the rent charge of a lease, much like an interest rate does for a loan. Multiply it by 2,400 to compare it with an APR: a money factor of ${e.moneyFactor} is roughly ${aprText(e.moneyFactor)} APR.` },
  { q: 'What is residual value?', a: "The residual is what the leasing company expects the car to be worth at the end of the lease, set as a percentage of MSRP. A higher residual means less depreciation to pay for and a lower monthly payment." },
];

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** What a nearly new car is driven in a year: the years people lease. */
const young = allCars(LAST_MILEAGE_YEAR - 1);

export default function LeaseCalculatorPage() {
  return (
    <CalculatorPage
      path="/lease-calculator"
      h1="Car lease calculator"
      intro="Estimate your monthly lease payment from MSRP, residual, and money factor."
      calculator={<LeaseCalculator />}
      answer={answer}
      sources={[SRC.fedRentCharge, SRC.ftcFinance]}
      faq={faq}
      cta="Know the car before you lease"
    >
      <div className="prose-content">
        <h2>How to calculate a lease payment, step by step</h2>
        <p>These are the numbers from the example. Put yours in the calculator above.</p>
        <ol>
          <li>
            <strong>Residual value:</strong> {e.residualPct}% of the {usd0.format(e.msrp)} sticker price (MSRP) = {usd0.format(r.residual)}.
          </li>
          <li>
            <strong>Amount to finance:</strong> {usd0.format(e.price)} − {usd0.format(e.down)} down payment = {usd0.format(r.financed)}.
          </li>
          <li>
            <strong>Depreciation:</strong> ({usd0.format(r.financed)} − {usd0.format(r.residual)}) ÷ {e.months} months ={' '}
            {usd2.format(r.depreciation)} a month.
          </li>
          <li>
            <strong>Rent charge:</strong> ({usd0.format(r.financed)} + {usd0.format(r.residual)}) × {e.moneyFactor} ={' '}
            {usd2.format(r.rent)} a month.
          </li>
          <li>
            <strong>Payment before tax:</strong> {usd2.format(r.depreciation)} + {usd2.format(r.rent)} = {usd2.format(r.base)}. With{' '}
            {e.taxPct}% sales tax it is {usd2.format(r.monthly)}.
          </li>
        </ol>
        <p>Fees for starting and ending the lease are not in the calculator. Ask for them in writing.</p>

        <h2>What is a money factor in APR?</h2>
        <p>
          Multiply the money factor by 2,400 to get an approximate APR. The number comes from 2 × 12 × 100: the rent charge is figured on
          the amount you finance plus the residual, which is about twice what you owe on average, a year has 12 months, and a rate is
          given in percent. Moving the decimal point instead gives a wrong, much lower rate.
        </p>
      </div>
      <NumberTable
        caption="Money factors and the APR they roughly equal"
        head={['Money factor', 'APR, about']}
        rows={FACTORS.map((f) => [f.toFixed(4), aprText(f)])}
      />
      <div className="prose-content">
        <p>
          Ask the dealer for the money factor. The{' '}
          <a href={SRC.fedRentCharge.href} {...ext}>Federal Reserve</a> points out that it typically isn&apos;t disclosed to you.
        </p>

        <h2>What changes a lease payment the most?</h2>
        <p>Each row changes one number of the example, which costs {usd0.format(r.monthly)} a month with tax:</p>
      </div>
      <NumberTable
        caption="How one change moves the monthly lease payment of the example"
        head={['Change', 'Payment', 'Difference']}
        rows={CHANGES.map(([name, change]) => {
          const { monthly } = leasePayment({ ...e, ...change });
          return [name, usd0.format(monthly), difference(monthly - r.monthly)];
        })}
      />
      <div className="prose-content">
        <p>So negotiate the price of the car, even if you lease it, and compare the residual and the money factor between offers.</p>

        <h2>What can a lease cost you at the end?</h2>
        <p>
          The <a href={SRC.ftcFinance.href} {...ext}>FTC</a> names three costs to know before you sign:
        </p>
        <ul>
          <li>
            <strong>Extra miles.</strong> Most standard leases allow 15,000 miles a year or less. A higher limit will probably raise the
            payment, and driving more than agreed will probably cost a fee. To choose a limit, go by what you drive now. For comparison, the
            typical {young.year} car in New York State is driven{' '}
            <Link href={`${MILEAGE_PATH}#per-year`}>about {yearlyMiles(young.driven)} miles a year</Link>, and one in four more than{' '}
            {yearlyMiles(young.drivenHigh)}.
          </li>
          <li>
            <strong>Wear and damage.</strong> You are responsible for excess wear and damage, and for missing equipment.
          </li>
          <li>
            <strong>Leaving early.</strong> Ending the lease early can bring a substantial charge.
          </li>
        </ul>

        <h2>Leasing a used car? Check the VIN first</h2>
        <p>
          Lease deals hinge on the residual value, and a title brand or past damage lowers what a car is really worth. Before you
          sign, run a <Link href="/#vin-search">VIN check</Link> to confirm the history.
        </p>
      </div>
    </CalculatorPage>
  );
}
