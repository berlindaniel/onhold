/**
 * Everything the site shows, as one JSON file: curated facts, computed scores,
 * public record, report statistics and the reports themselves. Built with the site, so it is always in step.
 */
import type { APIRoute } from 'astro';
import { companies } from '../lib/data.ts';
import { overallParts } from '../lib/measures.ts';
import { OVERALL_PARTS, points, sum } from '../lib/overall.ts';

/** Null until a company has enough reports. `sample` says whether the reports behind it are synthetic. */
function overall(c: ReturnType<typeof companies>[number]) {
  const parts = overallParts(c);
  return parts && { score: Math.round(sum(parts)), sample: Boolean(c.stats?.sample), parts: OVERALL_PARTS.map(({ id, max }, i) => ({ id, points: Number(points(parts[i])), max })) };
}

export const GET: APIRoute = () => {
  const body = {
    generatedAt: new Date().toISOString(),
    license: 'Facts are sourced as cited per company. Sample reports are synthetic and marked sample: true.',
    companies: companies().map((c) => ({
      ...c.facts,
      scores: {
        overall: overall(c),
        reach: c.reach.score,
        reachChecks: c.reach.checks.map(({ id, points, max, status, detail }) => ({ id, points, max, status, detail })),
        frontDoor: c.door,
      },
      collector: {
        lastRun: c.observed?.runAt ?? null,
        pagesRead: c.verification.pagesRead,
        pagesTotal: c.verification.pagesTotal,
        numbersConfirmed: [...c.verification.seen.keys()],
      },
      publicRecord: c.record,
      reportStats: c.stats,
      reports: c.reports,
    })),
  };
  return new Response(JSON.stringify(body, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8' } });
};
