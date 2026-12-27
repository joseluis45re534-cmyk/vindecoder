import { Fragment } from 'react';
import { NMVTIS_DISCLAIMER, type DisclaimerBlock } from '@/lib/nmvtis-disclaimer';

// The text is in src/lib/nmvtis-disclaimer.ts, because our own PDF report prints it too.
// Never edit, shorten or rephrase it.

const Runs = ({ block }: { block: DisclaimerBlock }) =>
  block.runs.map((r, i) =>
    typeof r === 'string' ? (
      <Fragment key={i}>{r}</Fragment>
    ) : (
      <a key={i} href={r.href} target="_blank" rel="noopener noreferrer nofollow">
        {r.text}
      </a>
    ),
  );

export default function NmvtisDisclaimer() {
  const first = NMVTIS_DISCLAIMER.findIndex((b) => b.kind === 'li');
  const points = NMVTIS_DISCLAIMER.filter((b) => b.kind === 'li');
  const paragraph = (b: DisclaimerBlock, i: number) => (
    <p key={i}>
      <Runs block={b} />
    </p>
  );
  return (
    <>
      {NMVTIS_DISCLAIMER.slice(0, first).map(paragraph)}
      <ul>
        {points.map((b, i) => (
          <li key={i}>
            <Runs block={b} />
          </li>
        ))}
      </ul>
      {NMVTIS_DISCLAIMER.slice(first + points.length).map(paragraph)}
    </>
  );
}
