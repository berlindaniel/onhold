/** The shapes of the industry graph, one unit per day across and 0 to 100 up. Shared by the page and its script. */
type Values = (number | null)[];

/** Unbroken runs of days with a value: [first day, last day]. */
function runs(values: Values): [number, number][] {
  const out: [number, number][] = [];
  values.forEach((v, i) => {
    if (v === null) return;
    const open = out.at(-1);
    if (open && open[1] === i - 1) open[1] = i;
    else out.push([i, i]);
  });
  return out;
}
const points = (values: Values, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, k) => `${from + k} ${(100 - values[from + k]!).toFixed(1)}`).join('L');

export const line = (values: Values) => runs(values).map(([a, b]) => `M${points(values, a, b)}${a === b ? 'h0' : ''}`).join('');
/** Everything under the line. */
export const under = (values: Values) => runs(values).map(([a, b]) => `M${a} 100L${points(values, a, b)}L${b} 100Z`).join('');
/** The full height of the days that have a value. */
export const full = (values: Values) => runs(values).map(([a, b]) => `M${a} 0H${b}V100H${a}Z`).join('');
