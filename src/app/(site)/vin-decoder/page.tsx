import Link from 'next/link';
import { CheckLandingPage, checkMetadata } from '@/components/checks/CheckLandingPage';
import VinReader from '@/components/checks/VinReader';
import { NoteTable, Table, cell, ext, head, rowHead, tableLink } from '@/components/problems/Table';
import { MOTORCYCLE_MAKERS, TRUCK_MAKERS } from '@/lib/maker-wmis';
import { SRC } from '@/lib/sources';
import { CYCLE, EXAMPLE_VIN, FIRST_YEAR, LETTER_VALUES, WEIGHTS, YEAR_CODES, vinSum } from '@/lib/vin-read';

export const runtime = 'edge';
export const metadata = checkMetadata('vin-decoder');

const YEARS = [...YEAR_CODES].map((code, i) => ({ code, digit: FIRST_YEAR + i, letter: FIRST_YEAR + CYCLE + i }));
const HALVES = [YEARS.slice(0, CYCLE / 2), YEARS.slice(CYCLE / 2)];

/** NHTSA's vPIC, asked on 1 January 2027 for VINs that differ only in the 8th character: 1FTFW1E?*MF, 3GCUYDE?*MG, 1C6SRFF?*MN,
 *  5NPD84L?*LH, 2HGFC2F?*LH, 4T1G11A?*MU. For a Nissan Altima, a BMW 3 Series, and a Subaru Outback it changed nothing. */
const EIGHTH = [
  ['2021 Ford F-150', 'The engine', '5 is the 5.0-liter with 8 cylinders, P the 2.7-liter with 6.'],
  ['2021 Chevrolet Silverado', 'The engine', 'D is the 5.3-liter with 8 cylinders, T the 3.0-liter diesel.'],
  ['2021 Ram 1500', 'The engine', 'T is the 5.7-liter with 8 cylinders, G the 3.6-liter with 6.'],
  ['2020 Hyundai Elantra', 'The engine', 'F is the 2.0-liter, A the 1.4-liter.'],
  ['2020 Honda Civic', 'The trim', '5 is the LX, 7 the EX, 8 the Sport.'],
  ['2021 Toyota Camry', 'The model', 'K is the Camry. With a B, the same VIN is an Avalon.'],
] as const;

const lettersFor = (value: number) => Object.keys(LETTER_VALUES).filter((c) => LETTER_VALUES[c] === value).join(', ');
const sum = vinSum(EXAMPLE_VIN);

export default function Page() {
  return (
    <CheckLandingPage slug="vin-decoder" tool={<VinReader />}>
      <div className="prose-content">
        <h2>What does each VIN character mean?</h2>
        <p>
          A VIN has 17 characters in six parts. The <a href={SRC.vinContent.href} {...ext}>federal rule</a> says what each part stands for.
        </p>
      </div>
      <NoteTable
        caption="What the 17 characters of a VIN stand for"
        columns={['Characters', 'Name', 'What it tells you']}
        rows={[
          { id: 'vin-1-3', name: '1–3', value: 'Manufacturer code (WMI)', note: 'Who made the vehicle and what type it is. The first one or two characters stand for the country where the code is registered.' },
          { id: 'vin-4-8', name: '4–8', value: 'Description', note: 'Make, line, series, body, engine, and restraints such as air bags. Each maker writes this part in its own code.' },
          { id: 'vin-9', name: '9', value: 'Check digit', note: 'A digit or an X, calculated from the other 16 characters. It shows typing mistakes.' },
          { id: 'vin-10', name: '10', value: 'Model year', note: <>One letter or digit. See the <a href="#year-chart" className={tableLink}>year chart</a> below.</> },
          { id: 'vin-11', name: '11', value: 'Plant', note: 'The factory that put the VIN on the vehicle, in the maker’s own code.' },
          { id: 'vin-12-17', name: '12–17', value: 'Serial number', note: 'The maker numbers its vehicles one after another.' },
        ]}
      />
      <div className="prose-content">
        <p>
          A first character of 1, 4, 5, or 7 stands for the United States, 2 for Canada, 3 mostly for Mexico, J for Japan, and W for Germany.
          That is where the maker&apos;s code is registered, not always where the car was built. Our guide shows{' '}
          <Link href="/how-to/decode-wmi">how to read the first three characters</Link>. There are also lists for{' '}
          <Link href="/how-to/find-motorcycle-vin#motorcycle-codes">{Object.keys(MOTORCYCLE_MAKERS).length} motorcycle brands</Link> and{' '}
          <Link href="/how-to/semi-truck-vin#truck-codes">{Object.keys(TRUCK_MAKERS).length} truck makers</Link>. To see the crashes and
          inspections of a truck, use our <Link href="/semi-truck-vin-check">semi truck VIN check</Link>.
        </p>

        <h2 id="year-chart" className="scroll-mt-24">VIN year chart, {FIRST_YEAR} to {FIRST_YEAR + 2 * CYCLE - 1}</h2>
        <p>
          The 10th character is the model year. The codes start again every {CYCLE} years: T is 1996 and 2026. On cars, SUVs, and pickups, the 7th
          character tells you which one it is. A digit there means 1980 to 2009, a letter 2010 to 2039.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-x-2 sm:gap-x-6">
        {HALVES.map((rows) => (
          <Table
            key={rows[0].code}
            caption={`Model year by the 10th character of the VIN, codes ${rows[0].code} to ${rows[rows.length - 1].code}`}
            columns={
              <>
                <th scope="col" className={head}>10th<span className="max-sm:sr-only"> character</span></th>
                <th scope="col" className={head}>7th is a digit</th>
                <th scope="col" className={head}>7th is a letter</th>
              </>
            }
          >
            {rows.map((y) => (
              <tr key={y.code} className="border-t border-slate-100 tabular-nums">
                <th scope="row" className={`${rowHead} font-mono`}>{y.code}</th>
                <td className={cell}>{y.digit}</td>
                <td className={cell}>{y.letter}</td>
              </tr>
            ))}
          </Table>
        ))}
      </div>
      <div className="prose-content">
        <p>
          I, O, Q, U, Z, and 0 never stand for a year. The rule about the 7th character isn&apos;t for motorcycles, buses, trailers, and trucks
          over 10,000 lb, so go by their title. And a model year isn&apos;t a date: under the <a href={SRC.vinDefs.href} {...ext}>federal
          definition</a>, a car can be built in another calendar year than its model year.
        </p>

        <h2>Is the 8th character the engine?</h2>
        <p>
          Often, but not always. Characters 4 to 8 describe the car together, and each maker chooses what goes where. We asked{' '}
          <a href={SRC.vpic.href} {...ext}>NHTSA&apos;s decoder</a> about VINs that differ only in the 8th character:
        </p>
      </div>
      <NoteTable
        caption="What the 8th character of the VIN tells for six vehicles, according to NHTSA’s decoder"
        columns={['Vehicle', '8th character', 'Examples']}
        rows={EIGHTH.map(([name, value, note]) => ({ id: `eighth-${name.toLowerCase().replace(/ /g, '-')}`, name, value, note }))}
      />
      <div className="prose-content">
        <p>So look up the whole VIN before you order an engine part.</p>

        <h2 id="check-digit" className="scroll-mt-24">How is the check digit calculated?</h2>
        <p>
          Every letter counts as a number. Multiply each of the 17 numbers by the weight of its place, add everything up, and divide by 11. What
          is left over is the 9th character, and a 10 is written as X.
        </p>
      </div>
      <Table
        caption="What each letter of a VIN counts as in the check digit calculation"
        columns={
          <>
            <th scope="col" className={head}>Letters</th>
            <th scope="col" className={head}>Count as</th>
          </>
        }
      >
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((value) => (
          <tr key={value} className="border-t border-slate-100">
            <th scope="row" className={`${rowHead} font-mono`}>{lettersFor(value)}</th>
            <td className={`${cell} tabular-nums`}>{value}</td>
          </tr>
        ))}
      </Table>
      <div className="prose-content">
        <p>
          The weights from the first place to the last are {WEIGHTS.join(', ')}. The 9th place has the weight 0, because that is the check digit
          itself.
        </p>
        <p>
          <strong>Example:</strong> for {EXAMPLE_VIN}, the VIN in the federal rule, the sum is {sum}. Divided by 11, that is {Math.floor(sum / 11)}{' '}
          with {sum % 11} left over. So the 9th character has to be {sum % 11}, and it is.
        </p>

        <h2>Why won&apos;t my VIN decode?</h2>
        <ul>
          <li>
            <strong>One character is wrong.</strong> 5 and S, 8 and B, 2 and Z, or 0 and D are easily mixed up. When the check digit doesn&apos;t
            fit, the reader above looks for such a pair.
          </li>
          <li>
            <strong>You see an I, an O, or a Q.</strong> No VIN uses them. They are a 1 or a 0.
          </li>
          <li>
            <strong>It is shorter than 17 characters.</strong> The car is probably older than model year 1981. VINs had no standard format then,
            and <a href={SRC.vpicAbout.href} {...ext}>NHTSA&apos;s decoder starts with 1981</a>.
          </li>
          <li>
            <strong>The car was built for another market.</strong> The rule covers vehicles made for the United States, so NHTSA&apos;s decoder may
            know little about an imported one.
          </li>
          <li>
            <strong>Somebody made the number up.</strong> Compare the VIN on the dashboard, on the driver&apos;s door, and on the title. Here is{' '}
            <Link href="/how-to/check-vin-number">how to check a VIN</Link>, and what to do{' '}
            <Link href="/blog/vin-on-title-does-not-match-car">when the numbers differ</Link>.
          </li>
        </ul>

        <h2>What can&apos;t a VIN tell you?</h2>
        <p>
          A VIN is written at the factory and never changes. The rule doesn&apos;t ask for the color or the options, so the VIN alone
          doesn&apos;t show them. And nothing that happened later is in it. Three checks fill that gap:
        </p>
        <ul>
          <li><Link href="/salvage-check">Title brands</Link> such as salvage, rebuilt, or flood, from any state.</li>
          <li><Link href="/odometer-check">Mileage readings</Link> over the years.</li>
          <li><Link href="/recalls">Recalls</Link>. NHTSA shows for free which ones are still open on one car.</li>
        </ul>
      </div>
    </CheckLandingPage>
  );
}
