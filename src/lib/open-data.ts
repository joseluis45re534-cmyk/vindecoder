// Lookups by VIN in open government data: trucks (./truck-records.ts) and New York's yearly inspections (./new-york-mileage.ts). The
// visitor's browser asks the agency's server itself, so the VIN doesn't pass through ours and is stored nowhere. The note under each
// field and /privacy say so. Both agencies publish on Socrata, which answers any website and needs no key.

export type OpenRow = Readonly<Record<string, string | undefined>>;

/** Put a VIN into `query` only after vinProblem() had nothing against it. */
export async function askOpenData(server: string, dataset: string, query: string, signal?: AbortSignal): Promise<OpenRow[]> {
  const res = await fetch(`https://${server}/resource/${dataset}.json?$query=${encodeURIComponent(query.replace(/\s+/g, ' ').trim())}`, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as OpenRow[];
}

/** What a person typed or pasted, without spaces and dashes. */
export const cleanVin = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Why these characters can't be the VIN of one vehicle, or undefined. */
export function vinProblem(vin: string): string | undefined {
  if (!vin) return 'Enter the VIN first.';
  if (/[IOQ]/.test(vin)) return 'A VIN never has an I, O, or Q. It’s a 1 or a 0.';
  if (vin.length !== 17) return `That’s ${vin.length} character${vin.length === 1 ? '' : 's'}. A VIN has 17.`;
  // Inspectors type 11111111111111111 and the like when they can't read the VIN. The files hold hundreds of vehicles under those.
  if (new Set(vin).size < 5) return 'That isn’t the VIN of one vehicle.';
  return undefined;
}

/** "20261110" and "2026-11-10T09:30:00.000" → "2026-11-10". */
export const isoDay = (date = '') => {
  const d = date.replace(/-/g, '').slice(0, 8);
  return /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : '';
};
