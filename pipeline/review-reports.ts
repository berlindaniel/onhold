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
interface Waiting extends Row { contacted_on: string; request: string; channel: string; outcome: string; rating_overall: number; comment: string | null; flags: string[] }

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
const queue = () => db<Waiting[]>('rpc/review_queue', { method: 'POST', body: {}, secret: true });
if (!action) {
  const waiting = await queue();
  for (const r of waiting) {
    const found = [...r.flags, ...privacy(r.comment)].join(', ');
    console.log(`${r.id}  ${r.company}  ${r.contacted_on}  ${r.request} by ${r.channel}  ${r.outcome}  ${r.rating_overall}/5${found ? `  CHECK: ${found}` : ''}`);
    if (r.comment) console.log(`  ${JSON.stringify(r.comment)}`);
  }
  console.log(`${waiting.length} pending at ${DB_URL}`);
} else if ((action === 'publish' || action === 'reject') && ids.length) {
  if (!ids.every((id) => /^[0-9a-f-]{36}$/.test(id))) throw new Error('Report ids look like 3f0c1a52-....');
  const flagged = action === 'publish' && !options.has('flagged') ? (await queue()).filter((r) => ids.includes(r.id) && r.flags.length) : [];
  if (flagged.length) {
    for (const r of flagged) console.error(`${r.id}  ${r.company}  flagged: ${r.flags.join(', ')}`);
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
