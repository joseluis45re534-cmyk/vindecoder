/** The middle half of the cars as a bar, with a mark at the typical mileage. The numbers stand next to it; all rows of a table share `max`. */
export function MileageRange({ low, middle, high, max }: { low: number; middle: number; high: number; max: number }) {
  const at = (x: number) => `${Math.round((1000 * x) / max) / 10}%`;
  return (
    <span aria-hidden="true" className="relative mt-1.5 block h-1.5 rounded bg-slate-100">
      <span className="absolute inset-y-0 rounded bg-blue-300" style={{ left: at(low), right: at(max - high) }} />
      <span className="absolute -inset-y-0.5 -ml-0.5 w-1 rounded bg-blue-800" style={{ left: at(middle) }} />
    </span>
  );
}
