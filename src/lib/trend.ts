/**
 * The trend graph: several measures on one 0 to 100 index, one point per day.
 *
 * Availability comes from daily snapshots. The report lines come from the same snapshots once a company has real
 * reports. Until then they are worked out from the sample reports, by the same rules, and tagged SAMPLE.
 * A day with no data is a gap. Nothing is filled in or carried forward.
 */
import type { Report } from '../../pipeline/schema.ts';
import type { Company } from './data.ts';
import { WAIT_SCALE } from './measures.ts';
import { MIN_SCORE_DAYS, MIN_SCORE_N, dayWeights, receivedOn, reportDays, weightedMean, weightedMedian } from './scoring.ts';

const DAY = 86_400_000;
/** Each report figure covers this many days, ending on the day it is plotted. */
export const WINDOW = 30;
export const RANGES = [30, 90] as const;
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

/** Report figures for the 30 days ending on `day`. Keep in step with intake.window_stats() in supabase/migrations. */
export function windowStats(reports: Report[], day: string, min = { count: MIN_SCORE_N, days: MIN_SCORE_DAYS }): WindowStats {
  const from = addDays(day, 1 - WINDOW);
  const list = reports.filter((r) => r.date >= from && r.date <= day && receivedOn(r) <= day);
  const weights = dayWeights(list);
  const enough = [...weights.values()].reduce((a, b) => a + b, 0) >= min.count - 1e-9 && reportDays(list) >= min.days;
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

/** `index` puts a value on the shared scale. Speed is turned over so that up is better on every quality line. */
export const SERIES = [
  { id: 'availability', label: 'Availability', scale: 'Score 0–100', format: (v: number) => `${v} / 100`, index: (v: number) => v },
  { id: 'agent', label: 'Agent share', scale: '100 = agents only', format: (v: number) => `${Math.round(v)}%`, index: (v: number) => v },
  { id: 'quality', label: 'Quality', scale: 'Rating ÷ 5 × 100', format: (v: number) => `${v.toFixed(1)} / 5`, index: (v: number) => (v / 5) * 100 },
  { id: 'speed', label: 'Speed', scale: `100 = 0 min / 0 = ${WAIT_SCALE} min or more`, format: (v: number) => `${Math.round(v)} min`, index: (v: number) => Math.max(0, 100 - (v / WAIT_SCALE) * 100) },
  { id: 'resolved', label: 'Resolved', scale: '% of reports', format: (v: number) => `${Math.round(v)}%`, index: (v: number) => v },
] as const;
export type SeriesId = (typeof SERIES)[number]['id'];

export interface TrendDay {
  day: string;
  values: Record<SeriesId, number | null>;
}
export interface Trend {
  /** oldest first; as long as the longest range */
  days: TrendDay[];
  /** the report lines are synthetic */
  sample: boolean;
}

export function trend(c: Company): Trend | null {
  const last = [c.snapshots.at(-1)?.day, c.reports[0]?.date].filter((d): d is string => Boolean(d)).sort().at(-1);
  if (!last) return null;
  const sample = Boolean(c.stats?.sample);
  const taken = new Map(c.snapshots.map((s) => [s.day, s]));
  const length = Math.max(...RANGES);
  const days = Array.from({ length }, (_, i): TrendDay => {
    const day = addDays(last, i - length + 1);
    const snapshot = taken.get(day);
    const stats = sample ? windowStats(c.reports, day, SAMPLE_MIN) : snapshot;
    return {
      day,
      values: {
        availability: snapshot?.availability ?? null,
        agent: stats?.agentShare ?? null,
        quality: stats?.quality ?? null,
        speed: stats?.waitMinutes ?? null,
        resolved: stats?.resolvedRate ?? null,
      },
    };
  });
  return days.some((d) => Object.values(d.values).some((v) => v !== null)) ? { days, sample } : null;
}

/** SVG path on a 100 by 100 box. Days without data break the line. */
export function path(days: TrendDay[], id: SeriesId): string {
  const { index } = SERIES.find((s) => s.id === id)!;
  let open = false;
  return days.map(({ values }, i) => {
    const v = values[id];
    if (v === null) { open = false; return ''; }
    const at = `${((i / (days.length - 1)) * 100).toFixed(2)} ${(100 - index(v)).toFixed(2)}`;
    const step = `${open ? 'L' : 'M'}${at}`;
    open = true;
    return step;
  }).join('');
}
