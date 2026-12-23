/** The three measures every page leads with, in one shape so one component can draw them. */
import type { Company } from './data.ts';
import { good } from './scale.ts';

export interface MeasureValue {
  value: string | null;
  unit: string;
  /** how much of the bar is filled, 0 to 100 */
  fill: number;
  /** 0 poor to 100 good, for the bar colour */
  good: number;
  /** true when the figure comes from synthetic sample reports */
  sample: boolean;
}

/** The wait bar runs from 0 to this many minutes. */
export const WAIT_SCALE = 60;

export const MEASURES = [
  { id: 'availability', label: 'Availability', definition: 'Documented human access and staffed hours', scale: '0–100', better: 'Higher', origin: 'Cited sources' },
  { id: 'speed', label: 'Speed', definition: 'Median wait for human (all reports)', scale: 'Minutes', better: 'Lower', origin: 'Customer reports' },
  { id: 'quality', label: 'Quality', definition: 'Mean customer rating (all reports)', scale: '1–5', better: 'Higher', origin: 'Customer reports' },
] as const;

export function measures(c: Company): Record<(typeof MEASURES)[number]['id'], MeasureValue> {
  const sample = Boolean(c.stats?.sample);
  const minutes = c.stats?.medianMinutesToHuman ?? null;
  const mean = c.stats?.overall.mean ?? null;
  return {
    availability: { value: String(c.reach.score), unit: '/ 100', fill: c.reach.score, good: good.score(c.reach.score), sample: false },
    speed: { value: minutes === null ? null : String(minutes), unit: 'min', fill: minutes === null ? 0 : Math.min(100, (minutes / WAIT_SCALE) * 100), good: good.wait(minutes ?? 0), sample },
    quality: { value: mean === null ? null : mean.toFixed(1), unit: '/ 5', fill: mean === null ? 0 : (mean / 5) * 100, good: good.rating(mean ?? 1), sample },
  };
}
