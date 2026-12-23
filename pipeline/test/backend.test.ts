/**
 * Tests the running local database through its public API: pnpm db:start, pnpm snapshot, pnpm test:backend.
 * Emails go to the local test mailbox. The bot test runs with Cloudflare's always-pass key, so it needs internet access.
 * Writes test reports for one company and removes them again. Refuses any database that is not local.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { DB_URL, db, isLocal } from '../lib/db.ts';
import type { Report } from '../schema.ts';
import { windowStats } from '../../src/lib/trend.ts';

if (!isLocal) throw new Error('These tests write data and only run against a local database');

const COMPANY = 'united';
const MARK = 'onhold-backend-test';
const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10);
const RUN = `${process.pid}-${Date.now()}`;
const SITE = 'http://localhost:4321';
const MAILBOX = 'http://127.0.0.1:54324/api/v1';
let count = 0;
const person = () => `person-${RUN}-${count++}@example.org`;

interface Sender { email?: string; address?: string; token?: string; website?: string; origin?: string }
/** Through the public function, like the form. Every call is a new person at a new address unless given. */
const submit = (report: unknown, { email = person(), address = `test-${RUN}-${count++}`, token = 'test', website = '', origin = SITE }: Sender = {}) =>
  fetch(`${DB_URL}/functions/v1/submit-report`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': address },
    body: JSON.stringify({ report, email, token, website }),
  }).then(async (r) => { await r.text(); return r.status; });
/** Links mailed to an address, newest first. */
async function links(email: string): Promise<string[]> {
  const { messages } = await (await fetch(`${MAILBOX}/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
  return Promise.all(messages.map(async ({ ID }: { ID: string }) => /#([0-9a-f]{64})/.exec((await (await fetch(`${MAILBOX}/message/${ID}`)).json()).Text)![1]));
}
const confirm = (token: string) => db<{ status: string; company: string }>('rpc/confirm_report', { method: 'POST', body: { token } });
async function send(report: unknown, sender: Sender = {}) {
  const email = sender.email ?? person();
  assert.equal(await submit(report, { ...sender, email }), 202);
  return confirm((await links(email))[0]);
}
/** Straight into the table, for tests about figures and not about intake. */
const insert = (rows: Record<string, unknown>[]) => db('reports', { method: 'POST', body: rows, secret: true });
const queue = () => db<{ id: string; comment: string; flags: string[] }[]>('rpc/review_queue', { method: 'POST', body: {}, secret: true });
const flagsOf = async (comment: string) => (await queue()).find((r) => r.comment === comment)!.flags;
const statuses = async (comment: string) =>
  (await db<{ status: string }[]>(`reports?comment=eq.${encodeURIComponent(comment)}&select=status&order=status`, { secret: true })).map((r) => r.status);
const report = (over: Record<string, unknown> = {}) => ({
  company: COMPANY, contacted_on: today, contacted_hour: 14, request: 'refund', channel: 'phone', ai_share: 30,
  reached_human: true, minutes_to_human: 12, reached_by: 'asked', outcome: 'resolved', contacts: 1, total_minutes: 25, cost_usd: 0,
  rating_overall: 4, rating_access: 4, rating_speed: 3, rating_resolution: 5, rating_people: 5, rating_automation: 2, comment: MARK, ...over,
});
const status = (code: number) => (error: { status?: number; message: string }) => {
  assert.equal(error.status, code, error.message);
  return true;
};
const mine = `reports?comment=like.${MARK}*`;
const clean = async () => {
  await db(mine, { method: 'DELETE', secret: true });
  if ((await db<unknown[]>('company_snapshots?select=day&day=eq.' + today, { secret: true })).length) await retake();
};
/** Take the snapshot again with the same facts, for the test company only. */
async function retake() {
  const [row] = await db<Record<string, unknown>[]>(`company_snapshots?company=eq.${COMPANY}&day=eq.${today}&select=company,scoring_version,availability,automation_first,staffed_hours`, { secret: true });
  await db('rpc/take_snapshot', { method: 'POST', body: { facts: [{ ...row, name: 'United', industry: 'airline' }] }, secret: true });
}
before(clean);
after(clean);

test('a report waits for its email link, then for review, and stays private', async () => {
  const email = person();
  assert.equal(await submit(report(), { email }), 202);
  assert.deepEqual(await statuses(MARK), ['unconfirmed']);
  assert.equal((await queue()).length, 0);
  const [token] = await links(email);
  assert.deepEqual(await confirm(token), { status: 'received', company: COMPANY });
  assert.deepEqual(await confirm(token), { status: 'received', company: COMPANY }, 'second click');
  assert.deepEqual(await statuses(MARK), ['pending']);
  assert.equal((await db<unknown[]>(`${mine}&select=id`)).length, 0);
  await assert.rejects(confirm('0'.repeat(64)), status(404));
});

test('one person counts once per company in 30 days, however the address is spelled', async () => {
  const name = `one${RUN.replace('-', '')}`;
  const comment = `${MARK} repeat`;
  assert.equal((await send(report({ comment }), { email: `${name}@gmail.com` })).status, 'received');
  const alias = `${name.slice(0, 4)}.${name.slice(4)}+x@googlemail.com`;
  assert.equal((await send(report({ comment }), { email: alias })).status, 'repeat');
  assert.deepEqual(await statuses(comment), ['pending', 'rejected']);
  assert.equal((await send(report({ company: 'delta', comment: `${MARK} other company` }), { email: alias })).status, 'received');
  // The fourth in a day looks accepted, but no email goes out.
  assert.equal(await submit(report(), { email: `${name}@gmail.com` }), 202);
  assert.equal((await links(`${name}@gmail.com`)).length, 1);
});

test('no bot test, wrong site or bad email: nothing gets in', async () => {
  const comment = `${MARK} refused`;
  assert.equal(await submit(report({ comment }), { token: '' }), 403);
  assert.equal(await submit(report({ comment }), { origin: 'https://example.com' }), 403);
  for (const email of ['', 'no-at', 'a@b', 'a@b.com,c@d.com', 'a b@c.com', 'a@b.com\nBcc: c@d.com']) assert.equal(await submit(report({ comment }), { email }), 400, email);
  assert.deepEqual(await statuses(comment), []);
});

test('the public cannot write tables, moderate, take snapshots or read the review trail', async () => {
  const denied = (error: { status?: number }) => { assert.ok([401, 403, 404].includes(error.status!), String(error.status)); return true; };
  const direct = { report: report(), sender: { person: 'x', address: 'x', token_hash: 'x' } };
  await assert.rejects(db('rpc/receive_report', { method: 'POST', body: direct }), denied);
  await assert.rejects(db('rpc/submit_report', { method: 'POST', body: { report: report() } }), denied);
  await assert.rejects(db('rpc/review_queue', { method: 'POST', body: {} }), denied);
  await assert.rejects(db('reports', { method: 'POST', body: report() }), denied);
  await assert.rejects(db(mine, { method: 'PATCH', body: { status: 'published' } }), denied);
  await assert.rejects(db(mine, { method: 'DELETE' }), denied);
  await assert.rejects(db('rpc/take_snapshot', { method: 'POST', body: { facts: [] } }), denied);
  await assert.rejects(db('report_features?select=id'), denied);
  await assert.rejects(db('reports?select=status,created_at'), denied);
  await assert.rejects(db('companies', { method: 'POST', body: { slug: 'x', name: 'x', industry: 'airline' } }), denied);
});

test('bad input is refused', async () => {
  for (const over of [
    { company: 'nope' }, { rating_overall: 6 }, { rating_overall: null }, { channel: 'fax' }, { contacts: 0 },
    { contacted_on: daysAgo(400) }, { contacted_on: daysAgo(-5) }, { contacted_hour: 24 }, { cost_usd: -1 },
    { reached_human: null }, { ai_share: 'lots' }, { comment: 'x'.repeat(601) }, { comment: 'x'.repeat(7000) },
  ]) assert.equal(await submit(report(over)), 400, JSON.stringify(over).slice(0, 60));
  assert.equal(await submit(null), 400);
});

test('fields that do not apply are cleared', async () => {
  await submit(report({ reached_human: false, ai_share: 0, comment: `${MARK} cleared` }));
  const [row] = await db<Record<string, unknown>[]>(`reports?comment=eq.${encodeURIComponent(`${MARK} cleared`)}`, { secret: true });
  for (const field of ['minutes_to_human', 'reached_by', 'rating_people', 'rating_automation']) assert.equal(row[field], null, field);
});

test('a filled hidden field looks accepted but stores nothing', async () => {
  assert.equal(await submit(report({ comment: `${MARK} bot` }), { website: 'http://spam.example' }), 202);
  assert.deepEqual(await statuses(`${MARK} bot`), []);
});

test('one address can send five reports an hour, even all at once', async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => submit(report(), { address: `flood-${RUN}` })));
  assert.deepEqual(results.sort(), [202, 202, 202, 202, 202, 429, 429, 429]);
});

const pending = (over: Record<string, unknown>) => report({ status: 'pending', received_on: today, ...over });
const best = { rating_overall: 5, rating_access: 5, rating_speed: 5, rating_resolution: 5, rating_people: 5, rating_automation: 5 };

test('review flags: burst, copied comment, shared network, extreme scores, disposable email', async () => {
  await clean();
  await insert([pending({ comment: `${MARK} quiet` })]);
  assert.deepEqual(await flagsOf(`${MARK} quiet`), []);
  await insert([1, 2, 3].map((i) => pending({ ...best, comment: `${MARK} best ${i}` })));
  assert.deepEqual(await flagsOf(`${MARK} best 1`), ['identical extreme scores']);
  await insert([pending({ comment: `${MARK} 5` }), pending({ comment: `${MARK} 6` })]);
  assert.ok((await flagsOf(`${MARK} quiet`)).includes('burst'), 'six in a day flags all six');

  await clean();
  const praise = `${MARK} the agent was wonderful and fixed everything`;
  await send(report({ comment: `${praise} fast` }));
  await send(report({ company: 'chase', comment: `${praise} quickly` }));
  assert.deepEqual(await flagsOf(`${praise} fast`), ['copied comment'], 'the first one too');
  // Rejecting one does not clear the next.
  await db(`${mine}&status=eq.pending`, { method: 'PATCH', body: { status: 'rejected' }, secret: true });
  await send(report({ company: 'delta', comment: `${praise} today` }));
  assert.deepEqual(await flagsOf(`${praise} today`), ['copied comment']);
  await clean();

  for (const i of [1, 2, 3]) await send(report({ comment: `${MARK} net ${i}` }), { address: `office-${RUN}`, email: i === 3 ? `x${RUN}@mail.0-mail.com` : undefined });
  assert.deepEqual(await flagsOf(`${MARK} net 1`), ['shared network']);
  assert.deepEqual(await flagsOf(`${MARK} net 3`), ['shared network', 'disposable email']);
});

test('review flags: staff email, one private domain, earlier rejected report', async () => {
  await clean();
  await send(report({ comment: `${MARK} staff` }), { email: `s${RUN}@mail.delta.com` });
  assert.deepEqual(await flagsOf(`${MARK} staff`), ['listed company email']);
  for (const i of [1, 2, 3]) await send(report({ comment: `${MARK} own ${i}` }), { email: `p${i}@d${RUN}.net` });
  assert.deepEqual(await flagsOf(`${MARK} own 1`), ['shared email domain']);
  for (const i of [1, 2, 3]) await send(report({ comment: `${MARK} big ${i}` }), { email: `p${i}-${RUN}@outlook.com` });
  assert.deepEqual((await flagsOf(`${MARK} big 1`)).filter((f) => f !== 'burst'), []);

  const email = person();
  await send(report({ company: 'delta', comment: `${MARK} fake` }), { email });
  await db(`reports?comment=eq.${encodeURIComponent(`${MARK} fake`)}`, { method: 'PATCH', body: { status: 'rejected' }, secret: true });
  await send(report({ company: 'chase', comment: `${MARK} again` }), { email });
  assert.deepEqual(await flagsOf(`${MARK} again`), ['earlier report rejected']);
});

test('one IPv6 network counts as one address', async () => {
  const net = `2001:db8:${(process.pid % 65536).toString(16)}:${(Date.now() % 65536).toString(16)}`;
  const from = (address: string) => submit(report(), { address });
  assert.deepEqual(await Promise.all([1, 2, 3, 4, 5].map((i) => from(`${net}:${i}:2:3:4`))), [202, 202, 202, 202, 202]);
  assert.equal(await from(`${net}::9`), 429);
  assert.equal(await from(`2001:db8:ffff:${(Date.now() % 65536).toString(16)}::9`), 202);
});

test('hidden characters are removed from comments', async () => {
  await submit(report({ comment: `${MARK} a\u001b[2K\u200b\u202eb\u0007c` }));
  assert.deepEqual(await statuses(`${MARK} a [2K b c`), ['unconfirmed']);
});

test('review flags: slow campaign, unmatched scores, unusual wait; rejecting some keeps the rest flagged', async () => {
  await clean();
  await insert(Array.from({ length: 20 }, (_, i) => pending({ received_on: daysAgo(i % 5), comment: `${MARK} slow ${i}` })));
  assert.deepEqual(await flagsOf(`${MARK} slow 0`), ['rising volume']);
  await db(`reports?comment=like.${MARK}%20slow%201*`, { method: 'PATCH', body: { status: 'rejected' }, secret: true });
  assert.deepEqual(await flagsOf(`${MARK} slow 0`), ['rising volume']);
  await clean();
  await insert([
    pending({ comment: `${MARK} odd`, rating_access: 1, rating_speed: 1, rating_resolution: 2 }),
    pending({ comment: `${MARK} wait`, minutes_to_human: 1440 }),
  ]);
  assert.deepEqual(await flagsOf(`${MARK} odd`), ['scores do not match']);
  assert.deepEqual(await flagsOf(`${MARK} wait`), ['unusual wait']);
});

test('a stranger can delete a report sent in their name and gets no more mail', async () => {
  const email = person();
  const comment = `${MARK} stranger`;
  assert.equal(await submit(report({ comment }), { email }), 202);
  const [token] = await links(email);
  await db('rpc/decline_report', { method: 'POST', body: { token } });
  assert.deepEqual(await statuses(comment), []);
  await assert.rejects(confirm(token), status(404));
  assert.equal(await submit(report({ comment }), { email }), 202);
  assert.equal((await links(email)).length, 1);
  assert.deepEqual(await statuses(comment), []);
});

test('Proton and Fastmail variations are one person, alias services are flagged', async () => {
  const name = `v${RUN.replace('-', '')}`;
  assert.equal((await send(report(), { email: `${name}@proton.me` })).status, 'received');
  assert.equal((await send(report(), { email: `${name.slice(0, 3)}-${name.slice(3)}@pm.me` })).status, 'repeat');
  assert.equal((await send(report(), { email: `${name}@fastmail.com` })).status, 'received');
  assert.equal((await send(report(), { email: `any@${name}.fastmail.com` })).status, 'repeat');
  await send(report({ company: 'delta', comment: `${MARK} alias` }), { email: `${name}@duck.com` });
  assert.deepEqual(await flagsOf(`${MARK} alias`), ['alias email']);
});

test('the review list stays quick with 600 long comments', async () => {
  await clean();
  const words = 'agent refund flight card bill phone hold transfer supervisor account screen system ticket credit store repair signal bag seat line'.split(' ');
  const long = () => `${MARK} ${Array.from({ length: 85 }, () => words[Math.floor(Math.random() * words.length)]).join(' ')}`.slice(0, 600);
  await insert(Array.from({ length: 600 }, (_, i) => pending({ comment: long(), received_on: daysAgo(i % 60) })));
  let start = Date.now();
  assert.equal((await queue()).length, 100);
  assert.ok(Date.now() - start < 2000, `list took ${Date.now() - start} ms`);
  start = Date.now();
  await send(report({ company: 'delta', comment: long() }));
  assert.ok(Date.now() - start < 3000, `confirming took ${Date.now() - start} ms`);
  await clean();
});

test('rejecting a published report corrects the days it had changed', async () => {
  await compare(mixed(12));
  const facts = { company: COMPANY, scoring_version: 1, availability: 50, automation_first: null, staffed_hours: null };
  await db('company_snapshots', { method: 'POST', body: { ...facts, day: daysAgo(1), reports: 11, quality: 5 }, secret: true });
  try {
    await db(`${mine}&rating_overall=eq.1`, { method: 'PATCH', body: { status: 'rejected' }, secret: true });
    const [past] = await db<Record<string, number | null>[]>(`company_snapshots?company=eq.${COMPANY}&day=eq.${daysAgo(1)}`);
    assert.equal(past.quality, null);
    assert.ok(past.reports! < 11);
    assert.equal(past.availability, 50);
  } finally {
    await db(`company_snapshots?company=eq.${COMPANY}&day=eq.${daysAgo(1)}`, { method: 'DELETE', secret: true });
  }
});

/** Both sides of the same sum: the database snapshot and the site's own code. */
async function compare(rows: Record<string, unknown>[]) {
  await clean();
  await insert(rows.map((r, i) => ({ status: 'published', received_on: r.contacted_on, ...r, comment: `${MARK} ${i}` })));
  await retake();
  const [s] = await db<Record<string, number>[]>(`company_snapshots?company=eq.${COMPANY}&day=eq.${today}`);
  const site = windowStats(rows.map((r) => ({
    date: r.contacted_on, receivedOn: r.received_on ?? r.contacted_on, aiShare: r.ai_share, reachedHuman: r.reached_human, outcome: r.outcome,
    minutesToHuman: r.reached_human ? r.minutes_to_human : null, ratings: { overall: r.rating_overall },
  }) as unknown as Report), today);
  assert.deepEqual({ reports: s.reports, waitMinutes: s.wait_minutes, quality: s.quality, agentShare: s.agent_share, agentRate: s.agent_rate, resolvedRate: s.resolved_rate }, site);
  return site;
}
const mixed = (n: number, over: (i: number) => Record<string, unknown> = () => ({})) => Array.from({ length: n }, (_, i) =>
  report({
    contacted_on: daysAgo(i % 7), minutes_to_human: (i * 7) % 31, ai_share: 5 + ((i * 35) % 95), rating_overall: 1 + (i % 5),
    outcome: ['resolved', 'partial', 'unresolved'][i % 3], ...(i % 6 === 5 ? { reached_human: false, minutes_to_human: null, reached_by: null, rating_people: null } : {}), ...over(i),
  }));

test('no figures below ten counted reports', async () => {
  const nine = await compare([...mixed(9), report({ contacted_on: daysAgo(30), rating_overall: 1 })]);
  assert.equal(nine.reports, 9);
  assert.equal(nine.quality, null);
  assert.notEqual((await compare(mixed(10))).quality, null);
  assert.equal((await compare(mixed(12, (i) => ({ contacted_on: daysAgo(i % 6) })))).quality, null, 'six different days');
  // Forty on one day weigh as five, so they cannot make a score alone.
  assert.equal((await compare(mixed(40, () => ({ contacted_on: today })))).quality, null);
});

test('one busy day cannot decide a score, and the database and the site agree', async () => {
  const honest = mixed(12, () => ({ rating_overall: 2 }));
  const flood = mixed(50, () => ({ rating_overall: 5, contacted_on: daysAgo(3), received_on: daysAgo(10), minutes_to_human: 0, reached_human: true, reached_by: 'asked' }));
  const { quality } = await compare([...honest, ...flood]);
  assert.ok(quality! < 3, `12 reports of 2 and a flood of 50 fives gave ${quality}`); // unweighted: 4.4
  await compare(mixed(37, (i) => ({ contacted_on: daysAgo((i % 5) + (i % 8)), received_on: daysAgo(i % 8) })));

  // The modeling view must not use a snapshot from the day of the contact or later.
  const features = await db<Record<string, unknown>[]>(`report_features?company=eq.${COMPANY}`, { secret: true });
  assert.equal(features.length, 37);
  assert.ok(features.every((f) => f.prior_day === null || String(f.prior_day) < String(f.contacted_on)));
});
