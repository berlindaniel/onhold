/**
 * Moderate reports the automatic checks held.
 *
 *   node pipeline/review-reports.ts                              waves first, then the oldest held reports
 *   node pipeline/review-reports.ts publish <id> [<id>...]       make reports public
 *   node pipeline/review-reports.ts reject <id> [<id>...]        keep reports private
 *   node pipeline/review-reports.ts publish|reject --company <slug> --flag "<flag>"   a whole wave at once
 *   add --keep-comment or --drop-comment to decide a held comment (with publish, reject, or on its own as `comment`)
 *   add --dry-run to see the change without making it
 */
import { parseArgs } from './lib/io.ts';
import { DB_URL, db } from './lib/db.ts';

interface Waiting {
  id: string; company: string; status: string; contacted_on: string; received_on: string; request: string; channel: string; outcome: string;
  reached_human: boolean; minutes_to_human: number | null; ai_share: number; contacts: number; total_minutes: number | null; cost_usd: number | null;
  ratings: (number | null)[]; comment: string | null; comment_state: string; flags: string[];
}
interface Summary {
  held: number; held_comments: number; refused_day: number;
  clusters: { company: string; flag: string; held: number; quality: number }[];
}

const argv = process.argv.slice(2);
const option = (name: string) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : null);
const company = option('company');
const flag = option('flag');
const { flags: options, slugs } = parseArgs();
const [action, ...ids] = slugs.filter((s) => s !== company && s !== flag);
const comments = options.has('keep-comment') ? 'keep' : options.has('drop-comment') ? 'drop' : null;
const dry = options.has('dry-run');
const rpc = <T>(name: string, body: unknown) => db<T>(`rpc/${name}`, { method: 'POST', body, secret: true });
const queue = (only: string[] | null = null) => rpc<Waiting[]>('review_queue', { ids: only, max: 100 });

const print = (r: Waiting) => {
  console.log(`${r.id}  ${r.company}  ${r.status}  received ${r.received_on}  contact ${r.contacted_on}  ${r.request} by ${r.channel}  ${r.outcome}${r.flags.length ? `  CHECK: ${r.flags.join(', ')}` : ''}`);
  console.log(`  ratings ${r.ratings.map((v) => v ?? '-').join(' ')} (overall access speed resolution agents automation)  wait ${r.reached_human ? `${r.minutes_to_human ?? '?'} min` : 'no agent'}  automation ${r.ai_share}%  contacts ${r.contacts}  total ${r.total_minutes ?? '-'} min  fees ${r.cost_usd ?? '-'}`);
  if (r.comment) console.log(`  ${r.comment_state === 'held' ? 'HELD COMMENT ' : ''}${JSON.stringify(r.comment)}`);
};

/** Every held report of one company with one flag, a page at a time. */
async function wave(): Promise<string[]> {
  const rows = await db<{ id: string }[]>(
    `reports?select=id&status=eq.held&company=eq.${encodeURIComponent(company!)}&flags=cs.${encodeURIComponent(`{"${flag}"}`)}&order=id&limit=1000`, { secret: true });
  return rows.map((r) => r.id);
}

async function apply(targets: string[], what: 'publish' | 'reject' | null) {
  if (!targets.every((id) => /^[0-9a-f-]{36}$/.test(id))) throw new Error('Report ids look like 3f0c1a52-....');
  if (dry) {
    console.log(`Would ${what ?? 'update the comment of'} ${targets.length} report(s)`);
    return targets.length;
  }
  return rpc<number>('moderate', { ids: targets, action: what, comments });
}

if (!action) {
  const [waiting, summary] = await Promise.all([queue(), rpc<Summary>('review_summary', {})]);
  if (summary.clusters.length) {
    console.log('Held, by company and flag:');
    console.table(summary.clusters);
  }
  waiting.forEach(print);
  console.log(`${waiting.length} shown. Held: ${summary.held} reports, ${summary.held_comments} comments. Refused in 24 hours: ${summary.refused_day}. ${DB_URL}`);
} else if ((action === 'publish' || action === 'reject') && company && flag && !ids.length) {
  let total = 0;
  for (let targets = await wave(); targets.length; targets = await wave()) {
    total += await apply(targets, action);
    if (dry) break;
  }
  console.log(`${dry ? 'First page only. ' : ''}${total} report(s): ${action}`);
} else if (((action === 'publish' || action === 'reject') || (action === 'comment' && comments)) && ids.length && !company && !flag) {
  if (ids.length > 500) throw new Error('At most 500 ids at a time');
  const done = await apply(ids, action === 'comment' ? null : action);
  console.log(`${done} report(s): ${action}`);
  if (done !== ids.length) {
    console.error(`${ids.length - done} id(s) not found`);
    process.exitCode = 1;
  }
} else {
  console.error('Usage: review-reports.ts [publish|reject <id>... | publish|reject --company <slug> --flag "<flag>" | comment <id>... --keep-comment|--drop-comment] [--dry-run]');
  process.exitCode = 1;
}
