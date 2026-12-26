/** The Overall Score and the three measures every page leads with, in one shape so one component can draw them. */
import type { Company } from './data.ts';
import { overallPoints, sum } from './overall.ts';
import { good } from './scale.ts';
import { DEFAULT_RANGE, SERIES, average, trend, type SeriesId } from './trend.ts';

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
  { id: 'overall', label: 'Overall Score', definition: 'Outcomes, availability and speed in one number', scale: '0–100', better: 'Higher', origin: 'Cited sources and customer reports' },
  { id: 'availability', label: 'Availability Score', definition: 'How easy it is to reach a human', scale: '0–100', better: 'Higher', origin: 'Cited sources' },
  { id: 'speed', label: 'Speed', definition: 'Average wait to reach a person', scale: 'Minutes', better: 'Lower', origin: 'Customer reports' },
  { id: 'quality', label: 'Quality', definition: 'Average customer rating', scale: '1–5', better: 'Higher', origin: 'Customer reports' },
] as const;

/** Points per part of the Overall Score, averaged over the same days as the number on its trend graph, so they add up to it. */
export function overallParts(c: Company): number[] | null {
  const days = trend(c)?.days ?? [];
  const month = days.slice(-1 - DEFAULT_RANGE.span).flatMap((d) => (d.parts ? [d.parts] : []));
  const last = days.findLast((d) => d.parts)?.parts;
  const used = month.length ? month : last ? [last] : [];
  if (used.length) return used[0].map((_, i) => sum(used.map((parts) => parts[i])) / used.length);
  // no daily record yet: all reports
  return c.stats && overallPoints({
    quality: c.stats.overall.mean, resolved: c.stats.resolvedRate * 100, availability: c.reach.score,
    speed: c.stats.medianMinutesToHuman, human: 100 - c.stats.meanAiShare, automationFirst: c.door.index,
  });
}

/** Speed and Quality are the default numbers of their trend graphs, so a page never shows two values for one measure. */
export function measures(c: Company): Record<(typeof MEASURES)[number]['id'], MeasureValue> {
  const sample = Boolean(c.stats?.sample);
  const history = trend(c);
  const monthly = (id: SeriesId) => (history ? average(history.days, SERIES.find((s) => s.id === id)!, DEFAULT_RANGE)?.value ?? null : null);
  // no daily record yet: all reports
  const minutes = monthly('speed') ?? c.stats?.medianMinutesToHuman ?? null;
  const mean = monthly('quality') ?? c.stats?.overall.mean ?? null;
  const parts = overallParts(c);
  const overall = parts && Math.round(sum(parts));
  return {
    overall: { value: overall === null ? null : String(overall), unit: '/ 100', fill: overall ?? 0, good: good.score(overall ?? 0), sample },
    availability: { value: String(c.reach.score), unit: '/ 100', fill: c.reach.score, good: good.score(c.reach.score), sample: false },
    speed: { value: minutes === null ? null : String(Math.round(minutes)), unit: 'min', fill: minutes === null ? 0 : Math.min(100, (minutes / WAIT_SCALE) * 100), good: good.wait(minutes ?? 0), sample },
    quality: { value: mean === null ? null : mean.toFixed(1), unit: '/ 5', fill: mean === null ? 0 : (mean / 5) * 100, good: good.rating(mean ?? 1), sample },
  };
}
