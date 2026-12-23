/**
 * Moderate reports sent through the site.
 *
 *   node pipeline/review-reports.ts                         list what is waiting
 *   node pipeline/review-reports.ts publish <id> [<id>...]  make reports public
 *   node pipeline/review-reports.ts reject <id> [<id>...]   keep reports private
 *   add --dry-run to publish or reject to see the change without making it
 *
 * Flagged reports are only published with --flagged, after a closer look.
 */
import { parseArgs } from './lib/io.ts';
import { DB_URL, db } from './lib/db.ts';

interface Row { id: string; status: string; company: string }
interface Waiting extends Row {
  contacted_on: string; received_on: string; request: string; channel: string; outcome: string; reached_human: boolean; minutes_to_human: number | null;
  ai_share: number; contacts: number; total_minutes: number | null; cost_usd: number | null; ratings: (number | null)[]; comment: string | null; flags: string[];
}
interface Summary {
  mailed_day: number; limit_day: number; pending: number;
  companies: { company: string; pending: number; pending_quality: number; pending_wait: number | null; published: number; published_quality: number | null; published_wait: number | null }[];
}

/** Hints for the reviewer. Nothing is rejected automatically. */
function privacy(comment: string | null): string[] {
  if (!comment) return [];
  return [
    /\S+@\S+\.\S+/.test(comment) && 'email address',
    /(\d[\s-]?){7,}/.test(comment) && 'long number',
    /https?:|www\./i.test(comment) && 'link',
  ].filter((hint): hint is string => Boolean(hint));
}

const { flags: options, slugs: [action, ...ids] } = parseArgs();
/** Every reason to look twice, from the database and from the comment itself. */
const reasons = (r: Waiting) => [...r.flags, ...privacy(r.comment)];
const queue = async (only: string[] | null = null) => db<Waiting[]>('rpc/review_queue', { method: 'POST', body: { ids: only }, secret: true });
if (!action) {
  const [waiting, summary] = await Promise.all([queue(), db<Summary>('rpc/review_summary', { method: 'POST', body: {}, secret: true })]);
  for (const r of waiting) {
    const found = reasons(r).join(', ');
    console.log(`${r.id}  ${r.company}  received ${r.received_on}  contact ${r.contacted_on}  ${r.request} by ${r.channel}  ${r.outcome}${found ? `  CHECK: ${found}` : ''}`);
    console.log(`  ratings ${r.ratings.map((v) => v ?? '-').join(' ')} (overall access speed resolution agents automation)  wait ${r.reached_human ? `${r.minutes_to_human ?? '?'} min` : 'no agent'}  automation ${r.ai_share}%  contacts ${r.contacts}  total ${r.total_minutes ?? '-'} min  fees ${r.cost_usd ?? '-'}`);
    if (r.comment) console.log(`  ${JSON.stringify(r.comment)}`);
  }
  if (summary.companies.length) {
    console.log('\nLast 28 days, waiting against published:');
    console.table(Object.fromEntries(summary.companies.map(({ company, ...rest }) => [company, rest])));
  }
  console.log(`${waiting.length} of ${summary.pending} pending shown. Confirmation emails in 24 hours: ${summary.mailed_day} of ${summary.limit_day}. ${DB_URL}`);
} else if ((action === 'publish' || action === 'reject') && ids.length) {
  if (ids.length > 100) throw new Error('At most 100 ids at a time');
  if (!ids.every((id) => /^[0-9a-f-]{36}$/.test(id))) throw new Error('Report ids look like 3f0c1a52-....');
  const flagged = action === 'publish' && !options.has('flagged') ? (await queue(ids)).filter((r) => reasons(r).length) : [];
  if (flagged.length) {
    for (const r of flagged) console.error(`${r.id}  ${r.company}  flagged: ${reasons(r).join(', ')}`);
    console.error('Nothing changed. Add --flagged to publish these after a closer look.');
    process.exit(1);
  }
  // Unconfirmed reports cannot be published: the filter leaves them out.
  const filter = `reports?id=in.(${ids.join(',')})&status=neq.unconfirmed&select=id,status,company`;
  const status = action === 'publish' ? 'published' : 'rejected';
  const rows = options.has('dry-run')
    ? await db<Row[]>(filter, { secret: true })
    : await db<Row[]>(filter, { method: 'PATCH', body: { status }, secret: true, headers: { prefer: 'return=representation' } });
  for (const r of rows) console.log(`${options.has('dry-run') ? `would change ${r.status} to ${status}` : status}  ${r.id}  ${r.company}`);
  if (rows.length !== ids.length) {
    console.error(`${ids.length - rows.length} id(s) not found or not confirmed`);
    process.exitCode = 1;
  }
} else {
  console.error('Usage: review-reports.ts [publish|reject <id>...] [--dry-run]');
  process.exitCode = 1;
}
