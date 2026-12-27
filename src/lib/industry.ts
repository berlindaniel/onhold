/**
 * The trends of a whole industry: how much of the help came from AI and menus, and how customers rated it.
 * Each day is the plain average of the companies that have a value that day, so a big company counts as much as a small one.
 * Only real reports count (owner's request, 2026-12-26: the history has to be accurate). An industry has no line until enough of its
 * companies have real figures, and no published source could fill in the past: see "Industry trends" in docs/DATA-PROCESS.md.
 * The figures come from the daily snapshots, so every nightly build adds a day.
 */
import { INDUSTRIES, type Company } from './data.ts';
import type { Door } from './first-answer.ts';
import { RANGES, SPAN, trend, type Trend } from './trend.ts';

/** An industry needs this many companies with a value. */
const MIN_COMPANIES = 3;
/** 1 day is no trend, so this graph starts at a week. */
export const INDUSTRY_RANGES = RANGES.filter((r) => r.span >= 7);
/** Opens on the shortest range that holds the whole record, and on 6 months at most. */
export function openRange(lines: IndustryLine[]) {
  const known = Math.max(...lines.map((l) => l.ai.length - 1 - l.ai.findIndex((v) => v !== null)));
  return INDUSTRY_RANGES.find((r) => r.span >= known) ?? INDUSTRY_RANGES.find((r) => r.id === '6m')!;
}
export const QUALITY_MAX = 5;

export interface IndustryLine {
  id: string;
  label: string;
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
    const used = members.filter((t) => !t.sample && t.days.some((d) => d.values.agent !== null));
    if (used.length < MIN_COMPANIES) return null;
    const mean = (day: string, of: 'agent' | 'quality') => {
      const values = used.map((t) => byDay.get(t)!.get(day)?.[of] ?? null).filter((v) => v !== null);
      return values.length < MIN_COMPANIES ? null : values.reduce((a, b) => a + b, 0) / values.length;
    };
    const line = {
      id, label,
      ai: days.map((day) => { const human = mean(day, 'agent'); return human === null ? null : round(100 - human, 1); }),
      quality: days.map((day) => { const q = mean(day, 'quality'); return q === null ? null : round(q, 2); }),
    };
    // enough companies, but never on the same day
    return line.ai.some((v) => v !== null) ? line : null;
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

/** Who or what answers first in an industry today, in percent of its phone lines and chats, from cited facts only. */
export interface FirstAnswer { id: string; label: string; ai: number; menu: number; person: number; unknown: number }
export function firstAnswers(all: Company[]): FirstAnswer[] {
  const groups = [['all', 'All', all] as const, ...Object.entries(INDUSTRIES).map(([id, { label }]) => [id, label, all.filter((c) => c.facts.industry === id)] as const)];
  return groups.flatMap(([id, label, members]) => {
    const doors = members.flatMap((c) => [c.door.phone, c.door.chat]).filter((d) => d !== 'none');
    if (!doors.length) return [];
    const share = (kind: Door) => (doors.filter((d) => d === kind).length / doors.length) * 100;
    return [{ id, label, ai: share('ai'), menu: share('menu'), person: share('person'), unknown: share('unknown') }];
  });
}
