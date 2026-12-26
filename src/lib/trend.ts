/**
 * The trend graphs: one per measure, all drawn the same way, one point per day.
 * Height is how good the value is, from 0 (poor) to 100 (good), by the same rule that colours the bars.
 *
 * The Overall Score is worked out per day from the others (overall.ts). Availability comes from daily snapshots. The report lines come from the same snapshots once a company has real
 * reports. Until then they are worked out from the sample reports, by the same rules, and tagged SAMPLE.
 * A day with no data has no value: nothing is filled in or carried forward. A dotted line joins the days on either side.
 */
import type { Report } from '../../pipeline/schema.ts';
import type { Company } from './data.ts';
import { overallPoints, sum } from './overall.ts';
import { WAIT_POOR, good } from './scale.ts';
import { MIN_SCORE_DAYS, MIN_SCORE_N, dayWeights, receivedOn, reportDays, weightedMean, weightedMedian } from './scoring.ts';

const DAY = 86_400_000;
/** Each report figure covers this many days, ending on the day it is plotted. */
export const WINDOW = 30;
/** `span` is the number of days between the first and the last point. There is one value per day, so 1d is the day before and the latest. */
export const RANGES = [
  { id: '1d', name: '1 day', span: 1 },
  { id: '1w', name: '1 week', span: 7 },
  { id: '1mo', name: '1 month', span: 30 },
  { id: '6m', name: '6 months', span: 182 },
  { id: '1yr', name: '1 year', span: 365 },
] as const;
export const DEFAULT_RANGE = RANGES[2];
/** The longest range. Every line is drawn over this many days once; a range is a zoom on its right end. */
export const SPAN = Math.max(...RANGES.map((r) => r.span));
/** Rows of the Daily values table. */
export const TABLE_DAYS = 30;
/** Sample lines only have to show what the graph looks like, so they start earlier than real ones. */
const SAMPLE_MIN = { count: 3, days: 1 };
const MIN_WAITS = 3;

export interface WindowStats {
  reports: number;
  waitMinutes: number | null;
  quality: number | null;
  agentShare: number | null;
  agentRate: number | null;
  resolvedRate: number | null;
}

const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const round = (n: number, digits: number) => Number(`${Math.round(Number(`${n}e${digits}`))}e-${digits}`);

/**
 * Weights depend on every report, not only those in a window. A report's weight rests on its own day and the days
 * before it, so later reports do not change it and one calculation serves every day of the year.
 */
const weighed = new WeakMap<Report[], ReturnType<typeof dayWeights>>();
function weightsOf(reports: Report[]) {
  if (!weighed.has(reports)) weighed.set(reports, dayWeights(reports));
  return weighed.get(reports)!;
}

/** Report figures for the 30 days ending on `day`. Keep in step with intake.window_stats() in supabase/migrations. */
export function windowStats(reports: Report[], day: string, min = { count: MIN_SCORE_N, days: MIN_SCORE_DAYS }): WindowStats {
  const from = addDays(day, 1 - WINDOW);
  const list = reports.filter((r) => r.date >= from && r.date <= day && receivedOn(r) <= day);
  const weights = weightsOf(reports);
  const enough = list.reduce((sum, r) => sum + weights.get(r)!, 0) >= min.count - 1e-9 && reportDays(list) >= min.days;
  const waits = list.filter((r) => r.minutesToHuman !== null).map((r) => ({ value: r.minutesToHuman!, weight: weights.get(r)! }));
  const average = (of: (r: Report) => number) => weightedMean(list.map((r) => ({ value: of(r), weight: weights.get(r)! })));
  return {
    reports: list.length,
    waitMinutes: enough && waits.length >= MIN_WAITS ? round(weightedMedian(waits), 1) : null,
    quality: enough ? round(average((r) => r.ratings.overall), 2) : null,
    agentShare: enough ? round(100 - average((r) => r.aiShare), 1) : null,
    agentRate: enough ? round(100 * average((r) => Number(r.reachedHuman)), 1) : null,
    resolvedRate: enough ? round(100 * average((r) => Number(r.outcome === 'resolved')), 1) : null,
  };
}

/**
 * `good` is the height on the graph. `ticks` are the values at the top, the middle and the bottom; `ends` name the two
 * directions when the axis runs between two things. `change` words a difference: its unit, decimals and what up and down mean.
 */
export const SERIES = [
  { id: 'overall', label: 'Overall Score', cited: false, scale: '0–100', unit: '/ 100', value: (v: number) => String(Math.round(v)), good: (v: number) => good.score(v), ticks: ['100', '50', '0'], change: { unit: 'pts', digits: 0, up: '', down: '' }, ends: null },
  { id: 'availability', label: 'Availability Score', cited: true, scale: '0–100', unit: '/ 100', value: (v: number) => String(Math.round(v)), good: (v: number) => good.score(v), ticks: ['100', '50', '0'], change: { unit: 'pts', digits: 0, up: '', down: '' }, ends: null },
  { id: 'speed', label: 'Speed', cited: false, scale: `0–${WAIT_POOR} min (longer waits show as ${WAIT_POOR})`, unit: 'min', value: (v: number) => String(Math.round(v)), good: (v: number) => good.wait(v), ticks: ['0', String(WAIT_POOR / 2), String(WAIT_POOR)], change: { unit: 'min', digits: 0, up: 'slower', down: 'faster' }, ends: null },
  { id: 'quality', label: 'Quality', cited: false, scale: '1–5', unit: '/ 5', value: (v: number) => v.toFixed(1), good: (v: number) => good.rating(v), ticks: ['5', '3', '1'], change: { unit: 'pts', digits: 1, up: '', down: '' }, ends: null },
  { id: 'agent', label: 'Human vs automated', cited: false, scale: '100% human to 100% automated', unit: '% human', value: (v: number) => String(Math.round(v)), good: (v: number) => good.score(v), ticks: ['100', '50', '0'], change: { unit: 'pts', digits: 0, up: 'more human', down: 'less human' }, ends: ['More human', 'More automated'] },
  { id: 'resolved', label: 'Problems fixed', cited: false, scale: '0–100%', unit: '%', value: (v: number) => String(Math.round(v)), good: (v: number) => good.score(v), ticks: ['100', '50', '0'], change: { unit: 'pts', digits: 0, up: '', down: '' }, ends: null },
] as const;
type Series = (typeof SERIES)[number];
export const format = (s: Series, v: number) => `${s.value(v)}${s.unit.startsWith('%') ? '' : ' '}${s.unit}`;
export const height = (s: Series, v: number) => Math.min(100, Math.max(0, s.good(v)));
export type SeriesId = (typeof SERIES)[number]['id'];

export interface TrendDay {
  day: string;
  values: Record<SeriesId, number | null>;
  /** points per part of the Overall Score */
  parts: number[] | null;
}
export interface Trend {
  /** oldest first; SPAN + 1 days */
  days: TrendDay[];
  /** the report lines are synthetic */
  sample: boolean;
}

/** Worked out once per company: the index and its score boxes both ask for it. */
const known = new WeakMap<Company, Trend | null>();
export function trend(c: Company): Trend | null {
  if (!known.has(c)) known.set(c, build(c));
  return known.get(c)!;
}
function build(c: Company): Trend | null {
  const last = [c.snapshots.at(-1)?.day, c.reports[0]?.date].filter((d): d is string => Boolean(d)).sort().at(-1);
  if (!last) return null;
  const sample = Boolean(c.stats?.sample);
  const taken = new Map(c.snapshots.map((s) => [s.day, s]));
  const reports = sample ? [...c.reports, ...c.sampleHistory] : c.reports;
  const length = SPAN + 1;
  const days = Array.from({ length }, (_, i): TrendDay => {
    const day = addDays(last, i - length + 1);
    const snapshot = taken.get(day);
    const stats = sample ? windowStats(reports, day, SAMPLE_MIN) : snapshot;
    const values = {
      availability: snapshot?.availability ?? null,
      agent: stats?.agentShare ?? null,
      quality: stats?.quality ?? null,
      speed: stats?.waitMinutes ?? null,
      resolved: stats?.resolvedRate ?? null,
    };
    const parts = overallPoints({ ...values, human: values.agent, automationFirst: snapshot?.automationFirst ?? null });
    return { day, values: { overall: parts && sum(parts), ...values }, parts };
  });
  return days.some((d) => Object.values(d.values).some((v) => v !== null)) ? { days, sample } : null;
}

/** SVG path, one unit per day across and 0 to 100 up. Days without data break the line; a day alone gets zero length, so its round cap shows. */
export function path(days: TrendDay[], s: Series): string {
  let open = false;
  return days.map(({ values }, i) => {
    const v = values[s.id];
    if (v === null) { open = false; return ''; }
    const step = `${open ? 'L' : 'M'}${i} ${(100 - height(s, v)).toFixed(1)}${open ? '' : 'h0'}`;
    open = true;
    return step;
  }).join('');
}

/** SVG path of the joins: from the last day before each gap to the first day after it. Drawn dotted. */
export function joins(days: TrendDay[], s: Series): string {
  const known = days.flatMap(({ values }, i) => (values[s.id] === null ? [] : [{ i, y: (100 - height(s, values[s.id]!)).toFixed(1) }]));
  return known.slice(1).map((to, k) => (to.i - known[k].i > 1 ? `M${known[k].i} ${known[k].y}L${to.i} ${to.y}` : '')).join('');
}

/** The mean of the daily values in the range, or the last recorded value when the range has none. */
export function average(days: TrendDay[], s: Series, range: (typeof RANGES)[number]): { value: number; note: string } | null {
  const known = days.slice(-1 - range.span).map((d) => d.values[s.id]).filter((v) => v !== null);
  if (known.length) return { value: known.reduce((a, b) => a + b, 0) / known.length, note: `${range.id} average` };
  const last = days.findLast((d) => d.values[s.id] !== null);
  return last ? { value: last.values[s.id]!, note: `Last ${last.day}` } : null;
}
/** The number above a graph, as shown. */
export function summary(days: TrendDay[], s: Series, range: (typeof RANGES)[number]): { value: string; note: string } | null {
  const top = average(days, s, range);
  return top && { value: s.value(top.value), note: top.note };
}

export interface Change {
  direction: 'up' | 'down' | 'flat';
  /** the difference in the unit of the measure, such as "3 min slower" */
  text: string;
  /** whether the move is towards good */
  better: boolean;
}
/** Change over the past month: the latest recorded value less the last one recorded 30 or more days before it. */
export function change(days: TrendDay[], s: Series): Change | { from: string } | null {
  const at = days.findLastIndex((d) => d.values[s.id] !== null);
  if (at < 0) return null;
  const before = days.slice(0, Math.max(0, at - WINDOW + 1)).findLast((d) => d.values[s.id] !== null);
  // too short a record: the day the first change can be worked out
  if (!before) return { from: addDays(days.find((d) => d.values[s.id] !== null)!.day, WINDOW) };
  const now = days[at].values[s.id]!;
  const then = before.values[s.id]!;
  const size = Math.abs(now - then).toFixed(s.change.digits);
  if (Number(size) === 0) return { direction: 'flat', text: 'No change', better: false };
  const direction = now > then ? 'up' : 'down';
  return { direction, text: [size, s.change.unit, s.change[direction]].filter(Boolean).join(' '), better: s.good(now) > s.good(then) };
}
