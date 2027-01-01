// What the tables with one row for each state and DC share (./total-loss-rules.ts, ./vin-inspections.ts).

import { listText } from '@/lib/wording';

interface StateRow {
  state: string;
}

const DC = 'District of Columbia';
const isState = (r: StateRow) => r.state !== DC;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/** "New York" → "new-york": the row's anchor on the page, and the state's slug in ./us-states.ts. */
export const stateAnchor = (r: StateRow) => r.state.toLowerCase().replace(/ /g, '-');

/** "Alabama, Hawaii, and Washington, DC": the states in their order, DC at the end. */
export const stateNames = (rules: readonly StateRow[]) =>
  listText([...rules.filter(isState).map((r) => r.state), ...(rules.every(isState) ? [] : ['Washington, DC'])]);

/** "14 states and Washington, DC", "six states". */
export const statesText = (rules: readonly StateRow[]) => {
  const n = rules.filter(isState).length;
  return `${WORDS[n] ?? n} ${n === 1 ? 'state' : 'states'}${rules.every(isState) ? '' : ' and Washington, DC'}`;
};
