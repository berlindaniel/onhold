/**
 * Everything the site shows, as one JSON file: curated facts, computed scores,
 * public record, report statistics and the reports themselves. Built with the site, so it is always in step.
 */
import type { APIRoute } from 'astro';
import { companies } from '../lib/data.ts';
import { overallParts } from '../lib/measures.ts';
import { OVERALL_PARTS, sum } from '../lib/overall.ts';

/** Each part is 0 to 100, as on the site: how much it counts is not published here (owner's request, 2026-12-26).
 * Null until a company has enough reports. `sample` says whether the reports behind it are synthetic. */
function overall(c: ReturnType<typeof companies>[number]) {
  const parts = overallParts(c);
  return parts && { score: Math.round(sum(parts)), sample: Boolean(c.stats?.sample), parts: OVERALL_PARTS.map(({ id, max }, i) => ({ id, score: Math.round((parts[i] / max) * 100) })) };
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
        reachChecks: c.reach.checks.map(({ id, points, max, status, detail }) => ({ id, score: Math.round((points / max) * 100), status, detail })),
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
