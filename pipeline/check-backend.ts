/**
 * Check a hosted backend before and after going live. Changes nothing.
 *
 *   PUBLIC_SUPABASE_URL=... PUBLIC_SUPABASE_KEY=... PUBLIC_INTAKE_URL=... PUBLIC_LIVE_URL=... node pipeline/check-backend.ts https://onhold.fyi/
 */
import { DB_URL, db } from './lib/db.ts';
import { CONSENT_VERSION } from '../shared/report.ts';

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
const intake = process.env.PUBLIC_INTAKE_URL?.replace(/\/$/, '');
if (!intake) throw new Error('PUBLIC_INTAKE_URL is missing');
const post = (origin: string) => fetch(`${intake}/v1/reports`, {
  method: 'POST',
  headers: { origin, 'content-type': 'application/json' },
  body: JSON.stringify({
    id: crypto.randomUUID(), token: 'check', consent: { version: CONSENT_VERSION, publish: true, model: false, commercial: false },
    report: {
      company: 'none', contacted_on: new Date().toISOString().slice(0, 10), contacted_hour: null, request: 'other', channel: 'phone', ai_share: 0,
      reached_human: false, minutes_to_human: null, reached_by: null, outcome: 'unresolved', contacts: 1, total_minutes: null, cost_usd: null,
      rating_overall: 1, rating_access: 1, rating_speed: 1, rating_resolution: 1, rating_people: null, rating_automation: null, comment: null,
    },
  }),
  signal: AbortSignal.timeout(20_000),
}).then(async (r) => ({ status: r.status, text: await r.text() }));

result('companies are listed', (await db<unknown[]>('companies?select=slug')).length > 0, 'run pnpm snapshot with the hosted settings');
await refused('the public key cannot read review data', db('reports?select=status'));
await refused('the public key cannot add a report', db('reports', { method: 'POST', body: {} }));
await refused('the public key cannot skip the bot test', db('rpc/ingest_batch', { method: 'POST', body: { items: [] } }));
await refused('the public key cannot read the review list', db('rpc/review_queue', { method: 'POST', body: {} }));
await refused('the public key cannot take snapshots', db('rpc/take_snapshot', { method: 'POST', body: { facts: [] } }));
const other = await post('https://example.com');
result('other sites are refused', other.status === 403 && other.text.includes('Origin'), `${other.status} ${other.text}`);
const own = await post(new URL(site).origin);
result('the form is reachable and an invalid bot test is refused', own.status === 403 && own.text.includes('Bot test'), `${own.status} ${own.text} (502: a setting or the visitor address is missing, or a test key is in use)`);
const deletion = await fetch(`${intake}/v1/deletions`, {
  method: 'POST',
  headers: { origin: new URL(site).origin, 'content-type': 'application/json' },
  body: JSON.stringify({ code: `20260101-${'0'.repeat(64)}`, token: 'check' }),
  signal: AbortSignal.timeout(20_000),
}).then(async (r) => ({ status: r.status, text: await r.text() }));
result('a deletion without a bot test is refused', deletion.status === 403 && deletion.text.includes('Bot test'), `${deletion.status} ${deletion.text}`);
for (const [name, path, body] of [
  ['a vote', 'votes', { topic: 'pay', first: true }],
  ['a company request', 'requests', { name: 'Backend check', site: '' }],
] as const) {
  const response = await fetch(`${intake}/v1/${path}`, {
    method: 'POST',
    headers: { origin: new URL(site).origin, 'content-type': 'application/json' },
    body: JSON.stringify({ id: crypto.randomUUID(), token: 'check', ...body }),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  result(`${name} without a bot test is refused`, response.status === 403 && text.includes('Bot test'), `${response.status} ${text}`);
}
const live = process.env.PUBLIC_LIVE_URL?.replace(/\/$/, '');
if (!live) throw new Error('PUBLIC_LIVE_URL is missing');
for (const file of ['companies', 'debate', 'filing']) {
  const response = await fetch(`${live}/v1/${file}.json`, { signal: AbortSignal.timeout(20_000) });
  result(`${file}.json is published`, response.ok && Boolean(await response.json().catch(() => null)), String(response.status));
}
await refused('the public key cannot delete a report', db('rpc/delete_by_code', { method: 'POST', body: { codes: [] } }));
console.log(failed ? `${failed} failed` : 'All checks passed. Still needed by hand: one report from a phone and one from a computer.');
process.exitCode = failed ? 1 : 0;
