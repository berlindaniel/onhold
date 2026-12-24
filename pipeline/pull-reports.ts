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

const { flags } = parseArgs();
const dry = flags.has('dry-run');
/** Leaves data/reports/ alone. The deployed site uses this: its reports are read live and must stay deletable. */
const snapshotsOnly = flags.has('snapshots-only');

interface ReportRow {
  id: string; company: string; contacted_on: string; contacted_hour: number | null; request: string; channel: string;
  ai_share: number; reached_human: boolean; minutes_to_human: number | null; reached_by: string | null; outcome: string; contacts: number;
  total_minutes: number | null; cost_usd: number | null;
  rating_overall: number; rating_access: number; rating_speed: number; rating_resolution: number; rating_people: number | null; rating_automation: number | null;
  comment_public: string | null; received_on: string;
}
interface SnapshotRow {
  company: string; day: string; scoring_version: number; availability: number; automation_first: number | null; staffed_hours: number | null;
  reports: number; wait_minutes: number | null; quality: number | null; agent_share: number | null; agent_rate: number | null; resolved_rate: number | null;
}

const [reportRows, snapshotRows] = await Promise.all([
  snapshotsOnly ? Promise.resolve([] as ReportRow[]) : all<ReportRow>('reports?select=id,company,contacted_on,contacted_hour,request,channel,ai_share,reached_human,minutes_to_human,reached_by,outcome,contacts,total_minutes,cost_usd,rating_overall,rating_access,rating_speed,rating_resolution,rating_people,rating_automation,comment_public,received_on&order=id'),
  all<SnapshotRow>('company_snapshots?select=company,day,scoring_version,availability,automation_first,staffed_hours,reports,wait_minutes,quality,agent_share,agent_rate,resolved_rate&order=company,day'),
]);

let reports = 0;
let snapshots = 0;
for (const slug of companySlugs()) {
  const kept = (readJsonIfExists<ReportsFile>(paths.reports(slug))?.reports ?? []).filter((r) => !r.id.startsWith('db-'));
  const pulled = reportRows.filter((r) => r.company === slug).map((r) => ({
    id: `db-${r.id}`, sample: false, date: r.contacted_on, receivedOn: r.received_on, contactedHour: r.contacted_hour,
    request: r.request, channel: r.channel, aiShare: r.ai_share, reachedHuman: r.reached_human, minutesToHuman: r.minutes_to_human, reachedBy: r.reached_by,
    outcome: r.outcome, contacts: r.contacts, totalMinutes: r.total_minutes, costUsd: r.cost_usd,
    ratings: { overall: r.rating_overall, access: r.rating_access, speed: r.rating_speed, resolution: r.rating_resolution, people: r.rating_people, automation: r.rating_automation },
    text: r.comment_public, origin: null,
  }) as Report);
  const list = [...kept, ...pulled].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const recorded = snapshotRows.filter((s) => s.company === slug).map((s) => ({
    day: s.day, scoringVersion: s.scoring_version, availability: s.availability, automationFirst: s.automation_first, staffedHours: s.staffed_hours,
    reports: s.reports, waitMinutes: s.wait_minutes, quality: s.quality, agentShare: s.agent_share, agentRate: s.agent_rate, resolvedRate: s.resolved_rate,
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
