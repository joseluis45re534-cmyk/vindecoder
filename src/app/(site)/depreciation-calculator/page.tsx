import type { Metadata } from 'next';
import Link from 'next/link';
import CalculatorPage from '@/components/calculators/CalculatorPage';
import DepreciationCalculator from '@/components/calculators/DepreciationCalculator';
import NumberTable from '@/components/calculators/NumberTable';
import { LOAN_START, VALUE_START, loanBalance, usd0, valueByYear, yearlyLoss } from '@/lib/calculators';
import { pageMetadata } from '@/lib/seo';
import { SRC } from '@/lib/sources';

export const runtime = 'edge';

export const metadata: Metadata = pageMetadata({
  title: 'Car Depreciation Calculator: Future Value',
  description:
    'Free car depreciation calculator. Estimate how much a vehicle will be worth in 1–10 years based on purchase price and yearly depreciation rate.',
  path: '/depreciation-calculator',
});

// The example is what the calculator shows before you touch it.
const { price, firstYear, laterYears, years } = VALUE_START;
const values = valueByYear(price, firstYear, laterYears, years);
const end = values[years - 1].value;

// Two asking prices of one model, to show how to find a rate. Made-up numbers.
const FOUND = { new: 40000, used: 22000, years: 5 };
const foundRate = yearlyLoss(FOUND.new, FOUND.used, FOUND.years);

// The example car on a long loan without a down payment.
const LOAN = { months: 84, apr: LOAN_START.apr };
const against = valueByYear(price, firstYear, laterYears, LOAN.months / 12 - 1).map(({ year, value }) => {
  const owed = loanBalance(price, LOAN.apr, LOAN.months, 12 * year);
  return { year, value, owed };
});
const underwater = against.filter((y) => y.owed > y.value).length;

const RATES = [10, 12, 15, 18, 20, 25];
const AFTER = [1, 3, 5, 7, 10];
const percent = (n: number) => `${n.toFixed(0)}%`;

const answer =
  `To estimate what a car will be worth, take each year's loss off the value that was left the year before. A ${usd0.format(price)} car that loses ${firstYear}% in its first year and ${laterYears}% in each later year ` +
  `is worth ${usd0.format(values[0].value)} after one year and ${usd0.format(end)} after ${years === 5 ? 'five' : years}, ${percent(100 * (1 - end / price))} less than it cost. These rates are an example: every model loses value at its own pace.`;

const faq = [
  { q: 'How fast do cars depreciate?', a: 'Most new cars lose the largest share of value in the first year, then depreciate more gradually each year after. This calculator lets you set a first-year rate and a separate rate for later years.' },
  { q: 'What affects how fast a car loses value?', a: 'Mileage, condition, brand reliability, and title history. A salvage or branded title lowers the value well below that of the same car with a clean title.' },
  { q: 'How can I slow depreciation?', a: 'Buy a model with strong resale value, keep mileage reasonable, maintain it, and keep the title clean. Confirming a clean history with a VIN check protects resale value.' },
  { q: 'How do I find the depreciation rate of my model?', a: `Compare the price of a new one with asking prices for the same model at three or five years old. A car that costs ${usd0.format(FOUND.new)} new and ${usd0.format(FOUND.used)} at five years old lost ${foundRate.toFixed(1)}% a year.` },
];

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;

export default function DepreciationCalculatorPage() {
  return (
    <CalculatorPage
      path="/depreciation-calculator"
      h1="Car depreciation calculator"
      intro="See what a vehicle could be worth in the years ahead."
      calculator={<DepreciationCalculator />}
      answer={answer}
      sources={[SRC.ftcFinance, SRC.ftcTradeIn, SRC.cfpbCompareLoans]}
      faq={faq}
      cta="Protect your resale value"
    >
      <div className="prose-content">
        <h2>How to find the right rate for your car</h2>
        <p>There is no one rate for all cars, so take it from real prices:</p>
        <ol>
          <li>Look up what the model costs new, in the trim you want.</li>
          <li>
            Find asking prices for the same model and trim at three or five years old, with{' '}
            <Link href="/average-car-mileage">a normal mileage</Link>. Leave out cars with a salvage or rebuilt title, because they sell
            for less.
          </li>
          <li>
            Divide the used price by the new one. If the car costs {usd0.format(FOUND.new)} new and {usd0.format(FOUND.used)} at five
            years old, it kept {percent((100 * FOUND.used) / FOUND.new)}. That is a loss of {foundRate.toFixed(1)}% a year.
          </li>
          <li>Set both rates in the calculator to that number.</li>
        </ol>
        <p>This table turns the share a car kept into a yearly rate:</p>
      </div>
      <NumberTable
        caption="Yearly depreciation rate from the share of the new price a car kept"
        head={['Price kept', 'After 3 years', 'After 5 years']}
        rows={[80, 70, 60, 50, 40, 30].map((kept) => [`${kept}%`, ...[3, 5].map((n) => `${yearlyLoss(100, kept, n).toFixed(1)}% a year`)])}
      />

      <div className="prose-content">
        <h2>How much value is left after 1 to 10 years?</h2>
        <p>The share of the price that is left when a car loses the same percentage every year:</p>
      </div>
      <NumberTable
        caption="Share of the price left after 1 to 10 years, by yearly loss"
        head={['Loss a year', ...AFTER.map((n) => (n === 1 ? '1 year' : `${n} years`))]}
        rows={RATES.map((rate) => [`${rate}%`, ...AFTER.map((n) => percent(100 * Math.pow(1 - rate / 100, n)))])}
      />

      <div className="prose-content">
        <h2>When do you owe more than the car is worth?</h2>
        <p>
          A long loan can shrink more slowly than the car&apos;s value. Take the example car, bought for {usd0.format(price)} without a
          down payment on an {LOAN.months}-month loan at {LOAN.apr}% APR:
        </p>
      </div>
      <NumberTable
        caption={`Value of the example car against what is still owed on an ${LOAN.months}-month loan`}
        head={['After', 'Car is worth', 'You owe', 'Left if you sell']}
        rows={against.map(({ year, value, owed }) => [
          year === 1 ? '1 year' : `${year} years`, usd0.format(value), usd0.format(owed),
          `${value < owed ? '−' : ''}${usd0.format(Math.abs(value - owed))}`,
        ])}
      />
      <div className="prose-content">
        <p>
          In this example you owe more than the car is worth at the end of each of the first {underwater} years. That is called{' '}
          <a href={SRC.ftcTradeIn.href} {...ext}>negative equity</a>. It can cost you money when you sell the car, trade it in, or lose it
          in a total loss. A down payment or a shorter loan makes it less likely: compare the lengths in our{' '}
          <Link href="/auto-loan-calculator">auto loan calculator</Link>.
        </p>

        <h2>Title history drives resale value</h2>
        <p>
          Depreciation is not just about age and mileage. A salvage, rebuilt, or flood title can cut resale value far faster than
          normal wear. Before you buy, run a <Link href="/#vin-search">VIN check</Link> to confirm a clean history. It is the cheapest
          way to protect the value you are about to pay for.
        </p>
      </div>
    </CalculatorPage>
  );
}
