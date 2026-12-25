/**
 * Validate every data file against pipeline/schema.ts and the cross-file rules
 * the schema cannot express. Exits 1 on any error so CI blocks a bad merge.
 *
 *   node pipeline/validate.ts
 */
import { existsSync } from 'node:fs';
import { CompanyFile, ObservedFile, PublicRecord, ReportsFile, SnapshotsFile } from './schema.ts';
import { companySlugs, paths, readJson } from './lib/io.ts';

const errors: string[] = [];
const warnings: string[] = [];
const fail = (slug: string, msg: string) => errors.push(`${slug}: ${msg}`);
const warn = (slug: string, msg: string) => warnings.push(`${slug}: ${msg}`);

function parse<T>(schema: { safeParse: (v: unknown) => any }, path: string, slug: string): T | null {
  const result = schema.safeParse(readJson(path));
  if (result.success) return result.data as T;
  for (const issue of result.error.issues) fail(slug, `${path.split('/data/')[1]} ${issue.path.join('.')}: ${issue.message}`);
  return null;
}

const slugs = companySlugs();
for (const slug of slugs) {
  const company = parse<CompanyFile>(CompanyFile, paths.company(slug), slug);
  if (!company) continue;

  if (company.slug !== slug) fail(slug, `slug field "${company.slug}" does not match the file name`);

  const known = new Set(Object.keys(company.sources));
  const used = new Set<string>();
  const cite = (where: string, refs: string[]) => {
    for (const ref of refs) {
      used.add(ref);
      if (!known.has(ref)) fail(slug, `${where} cites "${ref}", which is not in sources`);
    }
  };
  company.phones.forEach((p) => cite(`phone ${p.id}`, p.sources));
  cite('chat', company.chat.sources);
  company.channels.forEach((c, i) => cite(`channel ${i} (${c.label})`, c.sources));
  company.tasks.forEach((t) => {
    cite(`task ${t.task}`, t.sources);
    t.paths.forEach((path, i) => cite(`"${t.label}" path ${i + 1}`, path.sources));
  });
  company.automation.statements.forEach((s, i) => cite(`automation statement ${i}`, s.sources));
  company.benchmarks.forEach((b) => cite(`benchmark ${b.label}`, b.sources));
  for (const id of known) if (!used.has(id)) warn(slug, `source ${id} is never cited`);

  const primaries = company.phones.filter((p) => p.primary).length;
  if (primaries > 1 || (company.phones.length > 0 && primaries === 0 && !company.coverageNote)) fail(slug, `expected exactly one primary phone line, found ${primaries}`);
  const ids = company.phones.map((p) => p.id);
  if (new Set(ids).size !== ids.length) fail(slug, 'phone ids must be unique');

  if (company.chat.available && company.chat.sources.length === 0) fail(slug, 'chat is marked available but cites no source');
  if (!company.chat.available && company.chat.humanHandoff) fail(slug, 'chat.humanHandoff is true but chat is not available');

  for (const phone of company.phones) {
    if (phone.hours.kind !== 'weekly') continue;
    if (phone.hours.tz !== 'local') {
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: phone.hours.tz });
      } catch {
        fail(slug, `phone ${phone.id}: "${phone.hours.tz}" is not an IANA timezone`);
      }
    }
    for (const span of phone.hours.spans) {
      if (span.close <= span.open) fail(slug, `phone ${phone.id}: span ${span.open}-${span.close} must close after it opens (split spans that cross midnight)`);
    }
  }

  const stale = (Date.now() - Date.parse(company.checkedAt)) / 86_400_000;
  if (stale > 120) warn(slug, `facts were last checked ${Math.round(stale)} days ago`);

  if (existsSync(paths.observed(slug))) parse(ObservedFile, paths.observed(slug), slug);
  if (existsSync(paths.publicRecord(slug))) parse(PublicRecord, paths.publicRecord(slug), slug);

  if (existsSync(paths.snapshots(slug))) {
    const days = parse<SnapshotsFile>(SnapshotsFile, paths.snapshots(slug), slug)?.snapshots.map((s) => s.day) ?? [];
    if (days.some((day, i) => i > 0 && day <= days[i - 1])) fail(slug, 'snapshots must be one per day, oldest first');
  }

  for (const [path, mustBeSample] of [[paths.reports(slug), false], [paths.sampleReports(slug), true], [paths.sampleHistory(slug), true]] as const) {
    if (!existsSync(path)) continue;
    const file = parse<ReportsFile>(ReportsFile, path, slug);
    if (!file) continue;
    for (const r of file.reports) {
      if (r.sample !== mustBeSample) fail(slug, `report ${r.id} has sample=${r.sample} in ${mustBeSample ? 'reports-sample' : 'reports'}/`);
      if (!r.reachedHuman && r.minutesToHuman !== null) fail(slug, `report ${r.id}: minutesToHuman must be null when no human was reached`);
      if (!r.reachedHuman && r.reachedBy !== null) fail(slug, `report ${r.id}: reachedBy must be null when no human was reached`);
      if (r.aiShare === 0 && r.ratings.automation !== null) fail(slug, `report ${r.id}: ratings.automation must be null when no automation was involved`);
      if (!r.reachedHuman && r.ratings.people !== null) fail(slug, `report ${r.id}: ratings.people must be null when no human was reached`);
    }
  }
}

for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`ERROR ${e}`);
console.log(`\n${slugs.length} companies checked: ${errors.length} errors, ${warnings.length} warnings`);
if (errors.length) process.exit(1);
