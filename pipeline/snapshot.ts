/**
 * Take today's snapshot of every company: scores from the cited facts (computed here, by the site's own code)
 * and 30-day report figures (computed in the database). Safe to run more than once a day; the last run wins.
 *
 *   node pipeline/snapshot.ts            also adds new companies to the database
 *   node pipeline/snapshot.ts --dry-run  print the facts and send nothing
 */
import { CompanyFile } from './schema.ts';
import { companySlugs, parseArgs, paths, readJson } from './lib/io.ts';
import { DB_URL, db } from './lib/db.ts';
import { STAFF_DOMAINS } from './lib/staff-domains.ts';
import { SCORING_VERSION, frontDoor, reach } from '../src/lib/scoring.ts';
import { staffedHoursPerWeek } from '../src/lib/hours.ts';

const facts = companySlugs().map((slug) => {
  const company = CompanyFile.parse(readJson(paths.company(slug)));
  const primary = company.phones.find((p) => p.primary);
  const hours = primary ? staffedHoursPerWeek(primary.hours as never) : null;
  return {
    company: slug,
    name: company.shortName,
    industry: company.industry,
    staff_domains: STAFF_DOMAINS[slug] ?? [],
    scoring_version: SCORING_VERSION,
    availability: reach(company).score,
    automation_first: frontDoor(company).index,
    staffed_hours: hours === null ? null : Math.round(hours * 10) / 10,
  };
});

if (parseArgs().flags.has('dry-run')) {
  console.table(facts);
} else {
  const taken = await db<number>('rpc/take_snapshot', { method: 'POST', body: { facts }, secret: true });
  console.log(`${taken} company snapshots taken at ${DB_URL}`);
}
