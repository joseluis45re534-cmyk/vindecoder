import { US_STATES } from '@/lib/us-states';
import { stateAnchor } from '@/lib/state-rules';

// One square for each state, about where it lies on a map. A square leads to the state's row in the table below it.
const ROWS = [
  'AK .. .. .. .. .. .. .. .. .. ME',
  '.. .. .. .. .. .. .. .. .. VT NH',
  'WA ID MT ND MN IL WI MI NY RI MA',
  'OR NV WY SD IA IN OH PA NJ CT ..',
  'CA UT CO NE MO KY WV VA MD DE ..',
  '.. AZ NM KS AR TN NC SC DC .. ..',
  '.. .. .. OK LA MS AL GA .. .. ..',
  'HI .. .. TX .. .. .. .. FL .. ..',
].map((r) => r.split(' '));

/** Dark, pale and white: they differ in brightness, so they also work without colors. */
const LOOKS = {
  dark: 'bg-blue-700 border-blue-700 text-white',
  pale: 'bg-blue-100 border-blue-400 text-blue-950',
  white: 'bg-white border-slate-300 text-slate-600',
} as const;

export interface MapGroup {
  label: string;
  look: keyof typeof LOOKS;
  states: readonly { state: string }[];
}

/** A map of the states in up to three groups, with a legend. Every state must stand in one of them. */
export function StateMap({ label, groups }: { label: string; groups: readonly MapGroup[] }) {
  return (
    <figure className="my-6">
      <nav aria-label={label} className="grid grid-cols-11 gap-0.5 sm:gap-1 max-w-xl mx-auto">
        {ROWS.flatMap((row, y) =>
          row.map((abbr, x) => {
            const s = US_STATES.find((u) => u.abbr === abbr);
            const group = s && groups.find((g) => g.states.some((r) => r.state === s.name));
            if (!group) return <span key={`${y}-${x}`} aria-hidden="true" />;
            return (
              <a
                key={abbr}
                href={`#${stateAnchor({ state: s.name })}`}
                title={`${s.name}: ${group.label}`}
                aria-label={`${s.name}: ${group.label}`}
                className={`flex items-center justify-center aspect-square rounded border text-[11px] sm:text-sm font-semibold hover:ring-2 hover:ring-blue-400 ${LOOKS[group.look]}`}
              >
                {abbr}
              </a>
            );
          }),
        )}
      </nav>
      <figcaption className="mt-4">
        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm text-slate-600">
          {groups.map((g) => (
            <li key={g.label} className="flex items-center gap-2">
              <span aria-hidden="true" className={`w-4 h-4 rounded border ${LOOKS[g.look]}`} />
              {g.label} ({g.states.length})
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
