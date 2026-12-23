/** Red to green for anything that runs from poor to good. Length and the printed value say the same, so colour is never alone. */

/** Waits this long or longer are fully red; half of it is amber. */
export const WAIT_POOR = 30;

/** Each kind of value as 0 (poor) to 100 (good). */
export const good = {
  score: (value: number, max = 100) => (value / max) * 100,
  rating: (value: number) => ((value - 1) / 4) * 100,
  wait: (minutes: number) => 100 - (minutes / WAIT_POOR) * 100,
};

/** The colour as a style value, mixed between the five anchors in global.css (0, 25, 50, 75, 100). */
export function tone(value: number): string {
  const at = Math.min(100, Math.max(0, value)) / 25;
  const from = Math.min(3, Math.floor(at));
  return `color-mix(in oklch, var(--scale-${from + 1}) ${((at - from) * 100).toFixed(1)}%, var(--scale-${from}))`;
}
