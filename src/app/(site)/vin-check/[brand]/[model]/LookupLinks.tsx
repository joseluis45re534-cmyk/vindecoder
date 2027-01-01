import { ext } from '@/components/problems/Table';
import { recallLookup } from '@/lib/recall-lookups';
import { SRC } from '@/lib/sources';

/** "nhtsa.gov/recalls or ford.com/support/recalls": where the VIN of one car shows its open recalls, free. */
export default function LookupLinks({ brand }: { brand: string }) {
  const lookup = recallLookup(brand);
  return (
    <>
      <a href={SRC.nhtsaRecalls.href} {...ext}>nhtsa.gov/recalls</a>
      {lookup && <> or <a href={lookup.href} {...ext}>{lookup.site}</a></>}
    </>
  );
}
