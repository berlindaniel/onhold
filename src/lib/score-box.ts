/** What the box behind a score needs: what went into the number, and how much of it there is. */
import type { Company } from './data.ts';
import { CATEGORY, CHANNEL } from './labels.ts';
import { overallParts } from './measures.ts';
import { OVERALL_PARTS } from './overall.ts';
import { reportStats } from './scoring.ts';
import { WINDOW, trend, type SeriesId } from './trend.ts';

/** The reports behind one figure. `rows` are what it is made of: [label, reports, value]. */
interface Basis {
  n: number;
  rows: [string, number, number][];
  /** one more thing the same reports say */
  also: [string, string][];
}
export interface ScoreData {
  /** each part of the Overall Score from 0 to 100; null for a part no source settles. What a part weighs stays out of the page. */
  overall: (number | null)[] | null;
  /** the seven checks in order, 0 to 100; -1 when no source settles one */
  checks: number[];
  checked: string;
  sample: boolean;
  /** published real reports that count so far */
  real: number;
  speed: Basis | null;
  quality: Basis | null;
}

const back = (day: string, n: number) => new Date(Date.parse(day) - n * 86_400_000).toISOString().slice(0, 10);

/**
 * The reports a figure rests on: those of the WINDOW days that end on the last day with a value.
 */
function behind(c: Company, id: SeriesId) {
  const all = c.stats?.sample ? [...c.reports, ...c.sampleHistory] : c.reports;
  const last = trend(c)?.days.findLast((d) => d.values[id] !== null);
  if (!last) return c.reports;
  const from = back(last.day, WINDOW - 1);
  return all.filter((r) => r.date >= from && r.date <= last.day);
}

export function scoreData(c: Company): ScoreData {
  const basis = (id: 'speed' | 'quality'): Basis | null => {
    const used = behind(c, id).filter((r) => id === 'quality' || r.minutesToHuman !== null);
    const stats = reportStats(used);
    if (!stats) return null;
    if (id === 'speed') {
      return {
        n: used.length,
        rows: stats.byChannel.filter((x) => x.medianMinutesToHuman !== null).map((x) => [CHANNEL[x.key], x.n, x.medianMinutesToHuman!]),
        also: stats.wait ? [['Range', `${Math.min(...used.map((r) => r.minutesToHuman!))} to ${stats.wait.max} min`]] : [],
      };
    }
    const rated = stats.dimensions.filter((d) => d.mean !== null).sort((a, b) => b.mean! - a.mean!);
    const part = (name: string, d?: (typeof rated)[number]): [string, string][] => (d ? [[name, `${CATEGORY[d.id].label} (${d.mean!.toFixed(1)} / 5)`]] : []);
    return {
      n: used.length,
      rows: stats.overall.counts.map((n, i) => [i === 4 ? '1 star' : `${5 - i} stars`, n, 5 - i]),
      also: [...part('Best', rated[0]), ...part('Weakest', rated.length > 1 ? rated.at(-1) : undefined)],
    };
  };
  return {
    overall: overallParts(c)?.map((p, i, all) => (i === all.length - 1 && p === 0 && c.door.index === null ? null : Math.round((p / OVERALL_PARTS[i].max) * 100))) ?? null,
    checks: c.reach.checks.map((x) => (x.status === 'unconfirmed' ? -1 : Math.round((x.points / x.max) * 100))),
    checked: c.facts.checkedAt,
    sample: Boolean(c.stats?.sample),
    real: c.real.counted,
    speed: basis('speed'),
    quality: basis('quality'),
  };
}
