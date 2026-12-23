/**
 * Turn one GitHub issue (opened from the site's report form or the issue template)
 * into a Report in data/reports/<slug>.json.
 *
 *   ISSUE_BODY="..." ISSUE_NUMBER=12 ISSUE_URL=https://github.com/... node pipeline/ingest-report.ts
 *   ... node pipeline/ingest-report.ts --dry-run     parse and validate only, write nothing
 *   node pipeline/ingest-report.ts --dry-run --file path/to/body.md
 */
import { readFileSync } from 'node:fs';
import { ReportsFile } from './schema.ts';
import { parseArgs, paths, readJsonIfExists, writeJson } from './lib/io.ts';
import { parseIssue } from './lib/report-issue.ts';

const { flags } = parseArgs();
const fileIndex = process.argv.indexOf('--file');
const parsed = parseIssue({
  number: process.env.ISSUE_NUMBER ?? '0',
  url: process.env.ISSUE_URL ?? null,
  receivedOn: (process.env.ISSUE_CREATED_AT ?? new Date().toISOString()).slice(0, 10),
  body: fileIndex > -1 ? readFileSync(process.argv[fileIndex + 1], 'utf8') : process.env.ISSUE_BODY ?? '',
});
if (parsed.problems) {
  console.error(`Report could not be read:\n- ${parsed.problems.join('\n- ')}`);
  process.exit(1);
}
const { slug, name, report } = parsed;
console.log(`Parsed report for ${name}:\n${JSON.stringify(report, null, 2)}`);

if (!flags.has('dry-run')) {
  const path = paths.reports(slug);
  const file = readJsonIfExists<ReportsFile>(path) ?? { slug, reports: [] };
  const reports = [...file.reports.filter((r) => r.id !== report.id), report].sort((a, b) => b.date.localeCompare(a.date));
  writeJson(path, ReportsFile.parse({ slug, reports }));
  console.log(`Wrote ${path}`);
}
