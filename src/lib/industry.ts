/**
 * The trends of a whole industry: how much of the help came from AI and menus, and how customers rated it.
 * Each day is the plain average of the companies that have a value that day, so a big company counts as much as a small one.
 * Real and sample figures never mix: an industry shows its sample until enough of its companies have real ones.
 */
import { INDUSTRIES, type Company } from './data.ts';
import { DEFAULT_RANGE, RANGES, SPAN, trend, type Trend } from './trend.ts';

/** An industry needs this many companies with a value. */
const MIN_COMPANIES = 3;
/** 1 day is no trend, so this graph starts at a week. */
export const INDUSTRY_RANGES = RANGES.filter((r) => r.span >= 7);
export const INDUSTRY_RANGE = INDUSTRY_RANGES.find((r) => r.id === '6m') ?? DEFAULT_RANGE;
export const QUALITY_MAX = 5;

export interface IndustryLine {
  id: string;
  label: string;
  sample: boolean;
  /** share handled by AI and menus, 0 to 100, oldest day first */
  ai: (number | null)[];
  /** average rating, 1 to 5 */
  quality: (number | null)[];
}

const round = (n: number, digits: number) => Number(n.toFixed(digits));

export function industryTrends(all: Company[]): { days: string[]; lines: IndustryLine[] } | null {
  const known = all.map((c) => ({ industry: c.facts.industry, trend: trend(c) })).filter((x): x is { industry: Company['facts']['industry']; trend: Trend } => x.trend !== null);
  if (!known.length) return null;
  const last = known.map((x) => x.trend.days.at(-1)!.day).sort().at(-1)!;
  const days = Array.from({ length: SPAN + 1 }, (_, i) => new Date(Date.parse(last) - (SPAN - i) * 86_400_000).toISOString().slice(0, 10));
  const byDay = new Map(known.map(({ trend: t }) => [t, new Map(t.days.map((d) => [d.day, d.values]))]));

  function build(id: string, label: string, members: Trend[]): IndustryLine | null {
    const real = members.filter((t) => !t.sample && t.days.some((d) => d.values.agent !== null));
    const sample = real.length < MIN_COMPANIES;
    const used = sample ? members.filter((t) => t.sample) : real;
    if (used.length < MIN_COMPANIES) return null;
    const mean = (day: string, of: 'agent' | 'quality') => {
      const values = used.map((t) => byDay.get(t)!.get(day)?.[of] ?? null).filter((v) => v !== null);
      return values.length < MIN_COMPANIES ? null : values.reduce((a, b) => a + b, 0) / values.length;
    };
    return {
      id, label, sample,
      ai: days.map((day) => { const human = mean(day, 'agent'); return human === null ? null : round(100 - human, 1); }),
      quality: days.map((day) => { const q = mean(day, 'quality'); return q === null ? null : round(q, 2); }),
    };
  }
  const lines = [
    build('all', 'All', known.map((x) => x.trend)),
    ...Object.entries(INDUSTRIES).map(([id, { label }]) => build(id, label, known.filter((x) => x.industry === id).map((x) => x.trend))),
  ].filter((x) => x !== null);
  return lines.length ? { days, lines } : null;
}

/** The average over a range, or null when it has no value in it. */
export function mean(values: (number | null)[], span: number): number | null {
  const known = values.slice(-1 - span).filter((v) => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
}
