/**
 * Copy published reports and daily snapshots from the database into data/, where the site build reads them.
 * Reads with the publishable key, so the database itself only returns published rows.
 *
 *   node pipeline/pull-reports.ts [--dry-run] [--snapshots-only]
 *
 * Reports that came from GitHub issues (gh-...) stay as they are. Database reports (db-...) are replaced as a
 * set, so one that is no longer published disappears here too. Snapshot days the database does not have are kept.
 */
import { existsSync, rmSync } from 'node:fs';
import { ReportsFile, SnapshotsFile, type Report } from './schema.ts';
import { companySlugs, parseArgs, paths, readJsonIfExists, writeJson } from './lib/io.ts';
import { DB_URL, all } from './lib/db.ts';
import { publishedReports } from './lib/published.ts';

const { flags } = parseArgs();
const dry = flags.has('dry-run');
/** Leaves data/reports/ alone. The deployed site uses this: its reports are read live and must stay deletable. */
const snapshotsOnly = flags.has('snapshots-only');

interface SnapshotRow {
  company: string; day: string; scoring_version: number; availability: number; automation_first: number | null; staffed_hours: number | null;
  reports: number; wait_minutes: number | null; quality: number | null; agent_share: number | null; agent_rate: number | null; resolved_rate: number | null; nps: number | null;
}

const [published, snapshotRows] = await Promise.all([
  snapshotsOnly ? new Map<string, Report[]>() : publishedReports(),
  all<SnapshotRow>('company_snapshots?select=company,day,scoring_version,availability,automation_first,staffed_hours,reports,wait_minutes,quality,agent_share,agent_rate,resolved_rate,nps&order=company,day'),
]);

let reports = 0;
let snapshots = 0;
for (const slug of companySlugs()) {
  const kept = (readJsonIfExists<ReportsFile>(paths.reports(slug))?.reports ?? []).filter((r) => !r.id.startsWith('db-'));
  const pulled = published.get(slug) ?? [];
  const list = [...kept, ...pulled].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const recorded = snapshotRows.filter((s) => s.company === slug).map((s) => ({
    day: s.day, scoringVersion: s.scoring_version, availability: s.availability, automationFirst: s.automation_first, staffedHours: s.staffed_hours,
    reports: s.reports, waitMinutes: s.wait_minutes, quality: s.quality, agentShare: s.agent_share, agentRate: s.agent_rate, resolvedRate: s.resolved_rate, nps: s.nps,
  }));
  const earlier = (readJsonIfExists<SnapshotsFile>(paths.snapshots(slug))?.snapshots ?? []).filter((s) => !recorded.some((r) => r.day === s.day));
  const days = [...earlier, ...recorded].sort((a, b) => a.day.localeCompare(b.day));
  reports += pulled.length;
  snapshots += recorded.length;
  const reportsFile = ReportsFile.parse({ slug, reports: list });
  const snapshotsFile = SnapshotsFile.parse({ slug, snapshots: days });
  if (dry) continue;
  if (!snapshotsOnly) {
    if (list.length) writeJson(paths.reports(slug), reportsFile);
    else if (existsSync(paths.reports(slug))) rmSync(paths.reports(slug));
  }
  if (days.length) writeJson(paths.snapshots(slug), snapshotsFile);
}
console.log(`${dry ? 'Would write' : 'Wrote'} ${reports} published reports and ${snapshots} snapshots from ${DB_URL}`);
