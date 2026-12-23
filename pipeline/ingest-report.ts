/**
 * Turn one GitHub issue (opened from the site's report form or the issue template)
 * into a Report in data/reports/<slug>.json.
 *
 *   ISSUE_BODY="..." ISSUE_NUMBER=12 ISSUE_URL=https://github.com/... node pipeline/ingest-report.ts
 *   ... node pipeline/ingest-report.ts --dry-run     parse and validate only, write nothing
 *   node pipeline/ingest-report.ts --dry-run --file path/to/body.md
 *
 * The body is a list of "### Heading" sections, which is what GitHub issue forms produce
 * and what the site's form composes. Unknown sections are ignored.
 */
import { readFileSync } from 'node:fs';
import { CompanyFile, RATING_DIMENSIONS, REACHED_BY, Report, ReportsFile } from './schema.ts';
import { companySlugs, parseArgs, paths, readJson, readJsonIfExists, writeJson } from './lib/io.ts';

const { flags } = parseArgs();
const fileIndex = process.argv.indexOf('--file');
const body = fileIndex > -1 ? readFileSync(process.argv[fileIndex + 1], 'utf8') : process.env.ISSUE_BODY ?? '';
const issueNumber = process.env.ISSUE_NUMBER ?? '0';
const issueUrl = process.env.ISSUE_URL ?? null;
const issueDate = (process.env.ISSUE_CREATED_AT ?? new Date().toISOString()).slice(0, 10);

function sections(markdown: string): Map<string, string> {
  const out = new Map<string, string>();
  const parts = markdown.replace(/\r/g, '').split(/^###\s+/m).slice(1);
  for (const part of parts) {
    const [heading, ...rest] = part.split('\n');
    const value = rest.join('\n').trim();
    out.set(heading.trim().toLowerCase(), value === '_No response_' ? '' : value);
  }
  return out;
}

const problems: string[] = [];
const fields = sections(body);
const get = (name: string) => fields.get(name.toLowerCase()) ?? '';

function oneOf<T extends string>(name: string, map: Record<string, T>): T | undefined {
  const raw = get(name).toLowerCase();
  const hit = Object.entries(map).find(([label]) => raw.startsWith(label));
  if (!hit) problems.push(`"${name}" must be one of: ${Object.keys(map).join(', ')}`);
  return hit?.[1];
}

function number(name: string, min: number, max: number, required = true): number | null {
  const raw = get(name).match(/-?\d+(\.\d+)?/)?.[0];
  if (raw === undefined) {
    if (required) problems.push(`"${name}" needs a number between ${min} and ${max}`);
    return null;
  }
  const n = Number(raw);
  if (n < min || n > max) problems.push(`"${name}" must be between ${min} and ${max}`);
  return n;
}

const companies = companySlugs().map((slug) => CompanyFile.parse(readJson(paths.company(slug))));
const wanted = get('Company').toLowerCase().trim();
const company = companies.find((c) => [c.slug, c.name.toLowerCase(), c.shortName.toLowerCase()].includes(wanted));
if (!company) problems.push(`"Company" must be one of: ${companies.map((c) => c.shortName).join(', ')}`);

const request = oneOf('Request', {
  refund: 'refund', change: 'change', cancel: 'cancel', dispute: 'dispute',
  billing: 'billing', technical: 'technical', other: 'other',
});
const channel = oneOf('Channel', {
  phone: 'phone', chat: 'chat', app: 'app', sms: 'sms', text: 'sms',
  social: 'social', email: 'email', 'in person': 'in_person', in_person: 'in_person',
});
const outcome = oneOf('Outcome', { resolved: 'resolved', partial: 'partial', unresolved: 'unresolved', 'not resolved': 'unresolved' });
const reached = oneOf('Reached a person', { yes: 'yes', no: 'no' });
const aiShare = number('Automation share', 0, 100);
// One "Rating: <dimension>" section each, 1 to 5. Agents and Automation are optional,
// and only count when that part of the contact happened.
const ratings = Object.fromEntries(RATING_DIMENSIONS.map(({ id, label }) => {
  const optional = id === 'people' || id === 'automation';
  const applies = id === 'people' ? reached === 'yes' : id === 'automation' ? (aiShare ?? 0) > 0 : true;
  const value = applies ? number(`Rating: ${label}`, 1, 5, !optional) : null;
  return [id, value === null ? null : Math.round(value)];
}));
const contacts = number('Contacts', 1, 50);
const minutes = reached === 'yes' ? number('Minutes to a person', 0, 1440, false) : null;
// Optional, and only read when a person was reached. Older reports do not have it, and GitHub
// writes "None" for an optional dropdown left alone.
const wayText = reached === 'yes' ? get('How you reached a person').toLowerCase() : '';
const wayRaw = wayText === 'none' ? '' : wayText;
const way = wayRaw ? REACHED_BY.find(({ id, label }) => wayRaw.startsWith(label.toLowerCase()) || wayRaw === id) : undefined;
if (wayRaw && !way) problems.push(`"How you reached a person" must be one of: ${REACHED_BY.map((w) => w.label).join(', ')}`);
// Optional extras for later modeling. An unreadable one is dropped, not a reason to refuse the report.
const optional = (name: string, max: number) => {
  const n = Number(get(name).match(/^\$?\s*(\d+(\.\d+)?)/)?.[1] ?? NaN);
  return n <= max ? n : null;
};
const hour = Number(get('Time of contact').match(/^([01]?\d|2[0-3]):[0-5]\d/)?.[1] ?? NaN);
const totalMinutes = optional('Total minutes', 10080);
const dateRaw = get('Date of contact').match(/\d{4}-\d{2}-\d{2}/)?.[0];
// Free text is stored as plain text; the site escapes it on render.
const text = get('What happened').replace(/\s+/g, ' ').trim().slice(0, 600) || null;

if (problems.length) {
  console.error(`Report could not be read:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

const report = Report.parse({
  id: `gh-${issueNumber}`,
  sample: false,
  date: dateRaw ?? issueDate,
  receivedOn: issueDate,
  request, channel, aiShare,
  reachedHuman: reached === 'yes',
  minutesToHuman: minutes,
  reachedBy: way?.id ?? null,
  outcome,
  contacts: Math.round(contacts!),
  contactedHour: Number.isNaN(hour) ? null : hour,
  totalMinutes: totalMinutes === null ? null : Math.round(totalMinutes),
  costUsd: optional('Fees paid', 100000),
  ratings,
  text,
  origin: issueUrl,
});

console.log(`Parsed report for ${company!.name}:\n${JSON.stringify(report, null, 2)}`);

if (!flags.has('dry-run')) {
  const path = paths.reports(company!.slug);
  const file = readJsonIfExists<ReportsFile>(path) ?? { slug: company!.slug, reports: [] };
  const reports = [...file.reports.filter((r) => r.id !== report.id), report].sort((a, b) => b.date.localeCompare(a.date));
  writeJson(path, ReportsFile.parse({ slug: company!.slug, reports }));
  console.log(`Wrote ${path}`);
}
