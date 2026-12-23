/**
 * Check a hosted backend before and after going live. Changes nothing.
 *
 *   PUBLIC_SUPABASE_URL=... PUBLIC_SUPABASE_KEY=... node pipeline/check-backend.ts https://example.org/onhold/
 */
import { DB_URL, db } from './lib/db.ts';

const site = process.argv[2];
if (!site) throw new Error('Usage: check-backend.ts <site address>');
let failed = 0;
const result = (name: string, ok: boolean, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${ok || !detail ? '' : `: ${detail}`}`);
};
const refused = async (name: string, call: Promise<unknown>) => {
  try { await call; result(name, false, 'allowed'); } catch (error) {
    const { status } = error as { status?: number };
    result(name, [401, 403, 404].includes(status!), String((error as Error).message));
  }
};
const post = (origin: string) => fetch(`${DB_URL}/functions/v1/submit-report`, {
  method: 'POST',
  headers: { origin, 'content-type': 'application/json' },
  body: JSON.stringify({ report: { company: 'none' }, email: 'check@example.org', token: 'check' }),
  signal: AbortSignal.timeout(20_000),
}).then(async (r) => ({ status: r.status, text: await r.text() }));

result('companies are listed', (await db<unknown[]>('companies?select=slug')).length > 0, 'run pnpm snapshot with the hosted settings');
await refused('the public key cannot read review data', db('reports?select=status'));
await refused('the public key cannot add a report', db('reports', { method: 'POST', body: {} }));
await refused('the public key cannot skip the bot test', db('rpc/receive_report', { method: 'POST', body: { report: {}, sender: {} } }));
await refused('the public key cannot read the review list', db('rpc/review_queue', { method: 'POST', body: {} }));
await refused('the public key cannot take snapshots', db('rpc/take_snapshot', { method: 'POST', body: { facts: [] } }));
const other = await post('https://example.com');
result('other sites are refused', other.status === 403 && other.text.includes('Origin'), `${other.status} ${other.text}`);
const own = await post(new URL(site).origin);
result('the form is reachable and an invalid bot test is refused', own.status === 403 && own.text.includes('Bot test'), `${own.status} ${own.text} (502: a setting or the visitor address is missing, or a test key is in use)`);
console.log(failed ? `${failed} failed` : 'All checks passed. Still needed by hand: one report from a phone and one from a computer.');
process.exitCode = failed ? 1 : 0;
