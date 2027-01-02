// The tables inside the how-to guides. A guide names one in its section (src/lib/how-to.ts), and it is drawn here, so that the
// codes and lookups aren't loaded wherever only the guides' texts are needed.

import { Fragment, type ReactNode } from 'react';
import Link from 'next/link';
import { NoteTable, Table, cell, ext, head, rowHead, tableLink } from '@/components/problems/Table';
import type { GuideTableName } from '@/lib/how-to';
import { MAKER_WMIS_RETRIEVED, MOTORCYCLE_MAKERS, TRUCK_MAKERS } from '@/lib/maker-wmis';
import { RECALL_LOOKUPS_CHECKED, TRUCK_RECALL_LOOKUPS, TRUCK_RECALL_NOTICES } from '@/lib/recall-lookups';
import { formatRevised } from '@/lib/site';
import { SRC } from '@/lib/sources';
import { TRUCK_CHECK_PATH } from '@/lib/truck-check';
import { codesByCountry } from '@/lib/vin-read';

const mono = 'font-mono font-semibold text-slate-900';
const NONE = 'none listed';

const Note = ({ children }: { children: ReactNode }) => <p className="-mt-3 mb-6 text-sm text-slate-600">{children}</p>;

/** Where the codes come from, and what a star means if the table has one. */
const CodesNote = ({ makers }: { makers: Record<string, string> }) => (
  <Note>
    Source: <a href={SRC.vpic.href} {...ext} className={tableLink}>NHTSA&apos;s vPIC database</a>, {formatRevised(MAKER_WMIS_RETRIEVED)}.
    {Object.values(makers).some((codes) => codes.includes('*')) && (
      <span className="block">* Another company registered this code, but NHTSA lists the brand under it too.</span>
    )}
  </Note>
);

function MotorcycleCodes() {
  return (
    <>
      <Table
        caption="The first three characters of the VIN, by motorcycle brand"
        columns={
          <>
            <th scope="col" className={head}>Brand</th>
            <th scope="col" className={head}>The VIN starts with</th>
          </>
        }
      >
        {Object.entries(MOTORCYCLE_MAKERS).map(([name, codes]) => (
          <tr key={name} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>{name}</th>
            <td className={cell}>
              {codesByCountry(codes).map(([country, list], i) => (
                <Fragment key={country}>
                  {i > 0 && '; '}
                  <span className={mono}>{list.join(', ')}</span> ({country})
                </Fragment>
              ))}
            </td>
          </tr>
        ))}
      </Table>
      <CodesNote makers={MOTORCYCLE_MAKERS} />
    </>
  );
}

function TruckCodes() {
  const list = (codes: string, chassis: boolean) =>
    codes.split(' ').filter((c) => c.includes('+') === chassis).map((c) => c.replace('+', '')).join(', ');
  return (
    <>
      <Table
        caption="The first three characters of the VIN, by truck maker"
        columns={
          <>
            <th scope="col" className={head}>Maker</th>
            <th scope="col" className={head}>Complete truck</th>
            <th scope="col" className={head}>Chassis for another company to finish</th>
          </>
        }
      >
        {Object.entries(TRUCK_MAKERS).map(([name, codes]) => (
          <tr key={name} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>{name}</th>
            {[false, true].map((chassis) => {
              const text = list(codes, chassis);
              return <td key={String(chassis)} className={cell}>{text ? <span className={mono}>{text}</span> : NONE}</td>;
            })}
          </tr>
        ))}
      </Table>
      <CodesNote makers={TRUCK_MAKERS} />
    </>
  );
}

const source = (key: keyof typeof SRC, text: string) => <a href={SRC[key].href} {...ext} className={tableLink}>{text}</a>;

function TruckPlaces() {
  return (
    <NoteTable
      caption="Where the VIN is on a heavy truck, by maker"
      columns={['Truck', 'Where the VIN is', 'Where you find it again']}
      rows={[
        {
          id: 'place-any',
          name: 'Any truck',
          value: 'Certification label: on the post that the driver’s door hangs on or latches to, or on the edge of the door',
          note: <>{source('certLabel', 'Federal law')} asks only for this label. Where the number is repeated depends on the maker.</>,
        },
        {
          id: 'place-freightliner',
          name: source('cascadiaManual', 'Freightliner Cascadia'),
          value: 'Label on the post behind the driver’s door',
          note: 'Two more labels show the VIN: one on the passenger’s door, which also lists the engine, the transmission, and the axles, and one on the post behind that door.',
        },
        {
          id: 'place-kenworth',
          name: source('kenworthManual', 'Kenworth T680 and T880'),
          value: 'Label on the edge or the frame of the driver’s door',
          note: 'The last six characters are on a plate on the back wall of the cab or the sleeper, on the left.',
        },
        {
          id: 'place-mack',
          name: source('mackManual', 'Mack heavy trucks'),
          value: 'Label in the cab: on the edge or the frame of the door, or on the base of the seat',
          note: 'The VIN is also stamped into the right-hand frame rail, between the brackets of the front spring.',
        },
        {
          id: 'place-peterbilt',
          name: source('peterbiltManual', 'Peterbilt conventional models'),
          value: 'Label on the edge or the frame of the driver’s door',
          note: 'The last six characters are on top of the right-hand frame rail, about 3 feet from the front end, and on the back of the cab, low on the left.',
        },
      ]}
    />
  );
}

/** Both samples stand in the makers' own documents. NHTSA's decoder gives the same model, class, axles, engine, year, and plant (asked 1 January 2027). */
const SAMPLES = ['1FUJGBDV4GLZZ9999', '1M2GR4GC9JM001001'] as const;
type Part = readonly [from: number, to: number, means: string];
const KEY: readonly (readonly [what: string, freightliner: Part, mack: Part])[] = [
  ['Maker', [1, 3, 'Freightliner, complete truck'], [1, 3, 'Mack, chassis for another company to finish']],
  ['Model', [5, 6, 'Cascadia 113 with a day cab, Class 8'], [4, 5, 'Granite']],
  ['Axles', [4, 4, 'Tractor with three axles, two of them driven'], [7, 7, 'Three axles, two of them driven']],
  ['Engine', [7, 8, 'Detroit DD13 with 12.8 liters, and air brakes'], [6, 6, 'Mack MP8 with 13 liters']],
  ['Class and brakes', [5, 8, 'In the codes for the model and the engine'], [8, 8, 'Class 8, air brakes']],
  ['Check digit', [9, 9, 'Calculated from the other 16'], [9, 9, 'Calculated from the other 16']],
  ['Model year', [10, 10, '2016'], [10, 10, '2018']],
  ['Plant', [11, 11, 'Cleveland, North Carolina'], [11, 11, 'Macungie, Pennsylvania']],
  ['Serial number', [12, 17, 'The chassis number'], [12, 17, 'The chassis number']],
];

function TruckKey() {
  return (
    <>
      <Table
        caption={`What each character means in two sample VINs: ${SAMPLES[0]} of a Freightliner Cascadia and ${SAMPLES[1]} of a Mack Granite`}
        columns={
          <>
            <th scope="col" className={head}>Part</th>
            <th scope="col" className={head}>Freightliner Cascadia</th>
            <th scope="col" className={head}>Mack Granite</th>
          </>
        }
      >
        {KEY.map(([what, ...trucks]) => (
          <tr key={what} className="border-t border-slate-100">
            <th scope="row" className={rowHead}>{what}</th>
            {trucks.map(([from, to, means], i) => (
              <td key={SAMPLES[i]} className={cell}>
                <span className={mono}>{SAMPLES[i].slice(from - 1, to)}</span>{' '}
                <span className="whitespace-nowrap text-xs text-slate-500">{from === to ? `place ${from}` : `places ${from}–${to}`}</span>
                <span className="block">{means}</span>
              </td>
            ))}
          </tr>
        ))}
      </Table>
      <Note>
        Sources: {source('freightlinerKey', 'Freightliner’s VIN key')}, its {source('cascadiaManual', 'Cascadia manual')}, and{' '}
        {source('mackManual', 'Mack’s manual for body builders')}.
      </Note>
    </>
  );
}

function TruckRecalls() {
  return (
    <>
      <NoteTable
        caption="Free recall lookups of truck makers"
        columns={['Maker', 'Free lookup', 'What it shows']}
        rows={[
          ...TRUCK_RECALL_LOOKUPS.map((l) => {
            const makers = l.brands.map(([name]) => name).join(', ');
            return {
              id: `recalls-${makers.toLowerCase().replace(/[^a-z]+/g, '-')}`,
              name: makers,
              value: <a href={l.href} {...ext} className={tableLink}>{l.site}</a>,
              note: `${l.shows.charAt(0).toUpperCase()}${l.shows.slice(1)}.${l.also ? ` ${l.also}` : ''}`,
            };
          }),
          ...TRUCK_RECALL_NOTICES.map((l) => ({
            id: `recalls-${l.brand.toLowerCase()}`,
            name: l.brand,
            value: <a href={l.href} {...ext} className={tableLink}>{l.site}</a>,
            note: 'Only the recall notices, without a search by VIN. Ask a dealer about your truck.',
          })),
        ]}
      />
      <Note>We opened each of these pages on {formatRevised(RECALL_LOOKUPS_CHECKED)}.</Note>
    </>
  );
}

function TruckHistory() {
  return (
    <NoteTable
      caption="Where to look up the history of a semi truck by VIN"
      columns={['What', 'Where', 'Good to know']}
      rows={[
        {
          id: 'history-crashes',
          name: 'Crashes',
          value: <Link href={TRUCK_CHECK_PATH} className={tableLink}>Our free truck lookup</Link>,
          note: 'Crashes with a death, an injury treated away from the scene, or a towed vehicle. The file doesn’t say who was at fault.',
        },
        {
          id: 'history-inspections',
          name: 'Roadside inspections',
          value: <Link href={TRUCK_CHECK_PATH} className={tableLink}>Our free truck lookup</Link>,
          note: 'Every defect that inspectors found since January 2024, and if it took the truck off the road.',
        },
        {
          id: 'history-recalls',
          name: 'Recalls',
          value: <a href="#truck-recalls" className={tableLink}>The maker’s free lookup</a>,
          note: 'Freightliner, Western Star, International, Mack, and Volvo have one. For other makes, ask a dealer.',
        },
        {
          id: 'history-theft',
          name: 'Theft and insurance salvage',
          value: <a href={SRC.nicb.href} {...ext} className={tableLink}>NICB VINCheck, free</a>,
          note: 'Only what the insurers that belong to the NICB reported.',
        },
        {
          id: 'history-title',
          name: 'Title brands and total losses',
          value: <Link href="/" className={tableLink}>A history report</Link>,
          note: 'Often with gaps on a heavy truck. Our preview shows for free how many records there are, so look before you pay.',
        },
      ]}
    />
  );
}

const TABLES: Record<GuideTableName, () => ReactNode> = {
  'motorcycle-codes': MotorcycleCodes,
  'truck-places': TruckPlaces,
  'truck-codes': TruckCodes,
  'truck-key': TruckKey,
  'truck-recalls': TruckRecalls,
  'truck-history': TruckHistory,
};

export function GuideTable({ name }: { name: GuideTableName }) {
  const Drawn = TABLES[name];
  return <Drawn />;
}
