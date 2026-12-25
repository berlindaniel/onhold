/** What the box behind a score needs: where the number comes from, what went into it, and how much of it there is. */
import type { Company } from './data.ts';
import { CATEGORY, CHANNEL } from './labels.ts';
import { reportStats } from './scoring.ts';
import { DEFAULT_RANGE, WINDOW, trend, type SeriesId } from './trend.ts';

/** The reports behind one figure. `rows` are what it is made of: [label, reports, value]. */
interface Basis {
  n: number;
  from: string;
  to: string;
  rows: [string, number, number][];
  /** one more thing the same reports say */
  also: [string, string][];
}
export interface ScoreData {
  /** points of the seven checks in order; -1 when no source settles one */
  checks: number[];
  sources: number;
  checked: string;
  /** some of the company's own pages could not be read */
  limited: boolean;
  sample: boolean;
  /** published real reports that count so far */
  real: number;
  speed: Basis | null;
  quality: Basis | null;
}

const back = (day: string, n: number) => new Date(Date.parse(day) - n * 86_400_000).toISOString().slice(0, 10);

/**
 * The reports a figure on the index rests on. It is the average of the daily values of the past month, and each daily
 * value covers the WINDOW days before it. Without a value in that month it is the last one recorded.
 */
function behind(c: Company, id: SeriesId) {
  const all = c.stats?.sample ? [...c.reports, ...c.sampleHistory] : c.reports;
  const days = trend(c)?.days ?? [];
  const known = days.slice(-1 - DEFAULT_RANGE.span).filter((d) => d.values[id] !== null);
  const last = known.at(-1) ?? days.findLast((d) => d.values[id] !== null);
  if (!last) return c.reports;
  const from = back((known[0] ?? last).day, WINDOW - 1);
  return all.filter((r) => r.date >= from && r.date <= last.day);
}

export function scoreData(c: Company): ScoreData {
  const basis = (id: 'speed' | 'quality'): Basis | null => {
    const used = behind(c, id).filter((r) => id === 'quality' || r.minutesToHuman !== null);
    const stats = reportStats(used);
    if (!stats) return null;
    const dates = used.map((r) => r.date).sort();
    const shared = { n: used.length, from: dates[0], to: dates.at(-1)! };
    if (id === 'speed') {
      return {
        ...shared,
        rows: stats.byChannel.filter((x) => x.medianMinutesToHuman !== null).map((x) => [CHANNEL[x.key], x.n, x.medianMinutesToHuman!]),
        also: stats.wait ? [['Shortest to longest', `${Math.min(...used.map((r) => r.minutesToHuman!))} to ${stats.wait.max} min`]] : [],
      };
    }
    const rated = stats.dimensions.filter((d) => d.mean !== null).sort((a, b) => b.mean! - a.mean!);
    const part = (name: string, d?: (typeof rated)[number]): [string, string][] => (d ? [[name, `${CATEGORY[d.id].label} (${d.mean!.toFixed(1)} / 5)`]] : []);
    return {
      ...shared,
      rows: stats.overall.counts.map((n, i) => [`${5 - i} / 5`, n, 5 - i]),
      also: [...part('Best part', rated[0]), ...part('Weakest part', rated.length > 1 ? rated.at(-1) : undefined)],
    };
  };
  return {
    checks: c.reach.checks.map((x) => (x.status === 'unconfirmed' ? -1 : x.points)),
    sources: new Set(c.reach.checks.flatMap((x) => x.sources)).size,
    checked: c.facts.checkedAt,
    limited: Boolean(c.facts.coverageNote),
    sample: Boolean(c.stats?.sample),
    real: c.real.counted,
    speed: basis('speed'),
    quality: basis('quality'),
  };
}
