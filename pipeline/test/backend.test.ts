/**
 * Tests the running local backend: pnpm db:start, then pnpm workers:dev in another terminal, then pnpm test:backend.
 * The archive test also needs pnpm workers:jobs. The bot test runs with Cloudflare's always-pass key, so it needs internet access.
 *
 * Works with its own companies (test-co-*) and removes them and their reports again. Refuses any database that is
 * not local. It scores every waiting report in the database, as the jobs Worker would.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { DB_URL, db, isLocal } from '../lib/db.ts';
import type { Report } from '../schema.ts';
import { windowStats } from '../../src/lib/trend.ts';
import { sleep } from '../lib/io.ts';

if (!isLocal) throw new Error('These tests write data and only run against a local database');

const INTAKE = process.env.INTAKE_URL ?? 'http://localhost:8787';
const JOBS = process.env.JOBS_URL ?? 'http://localhost:8788';
const SITE = 'http://localhost:4321';
const sql = postgres('postgresql://postgres:postgres@127.0.0.1:54322/postgres', { onnotice: () => {} });
const [A, B, C] = ['test-co-a', 'test-co-b', 'test-co-c'];
const COMPANIES = [A, B, C];

const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10);
const RUN = `${process.pid}-${Date.now()}`;
const address = () => `198.51.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const secret = () => randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', '');
const hashOf = (text: string) => createHash('sha256').update(text).digest('hex');
/** As the receipt shows it. */
const codeOf = (deleteCode: string, day = today) => `${day.replaceAll('-', '')}-${deleteCode}`;

const report = (over: Record<string, unknown> = {}) => ({
  company: A, contacted_on: today, contacted_hour: 14, request: 'refund', channel: 'phone', ai_share: 30,
  reached_human: true, minutes_to_human: 12, reached_by: 'asked', outcome: 'resolved', contacts: 1, total_minutes: 25, cost_usd: 0,
  rating_overall: 4, rating_access: 4, rating_speed: 3, rating_resolution: 5, rating_people: 5, rating_automation: 2, comment: null, ...over,
});

interface Sender { id?: string; address?: string; token?: string; website?: string; origin?: string; deleteCode?: string; consent?: unknown }
/** Through the intake Worker, like the form. Every call is a new address unless given. */
const submit = (body: unknown, s: Sender = {}) =>
  fetch(`${INTAKE}/v1/reports`, {
    method: 'POST',
    headers: { origin: s.origin ?? SITE, 'content-type': 'application/json', 'cf-connecting-ip': s.address ?? address() },
    body: JSON.stringify({
      id: s.id ?? randomUUID(), report: body, token: s.token ?? 'test', website: s.website ?? '',
      delete_code: s.deleteCode ?? secret(), consent: s.consent ?? { version: 1, publish: true, model: true, commercial: false },
    }),
  }).then(async (r) => { await r.text(); return r.status; });

/** Through the intake Worker, like the delete page. */
const remove = (code: unknown, s: Sender = {}) =>
  fetch(`${INTAKE}/v1/deletions`, {
    method: 'POST',
    headers: { origin: s.origin ?? SITE, 'content-type': 'application/json', 'cf-connecting-ip': s.address ?? address() },
    body: JSON.stringify({ code, token: s.token ?? 'test' }),
  }).then(async (r) => { await r.text(); return r.status; });

type Row = Record<string, any>;
const rowOf = async (id: string) => (await sql<Row[]>`select * from public.reports where id = ${id}`)[0];
/** The queue is between the answer and the row. */
async function until<T>(get: () => Promise<T | undefined | false>, what: string): Promise<T> {
  for (let i = 0; i < 100; i++) {
    const value = await get();
    if (value) return value;
    await sleep(150);
  }
  throw new Error(`Timed out: ${what}`);
}
/** Send and wait until it is in the database. */
async function send(over: Record<string, unknown> = {}, sender: Sender = {}) {
  const id = sender.id ?? randomUUID();
  assert.equal(await submit(report(over), { ...sender, id }), 202);
  return until(() => rowOf(id), 'report stored');
}
const rpc = <T = unknown>(name: string, body: unknown, withSecret = false) => db<T>(`rpc/${name}`, { method: 'POST', body, secret: withSecret });
const score = () => sql`select public.score_reports(100000)`;
const refresh = () => sql`select public.refresh_stats(100000)`;
const status = (expected: number) => (error: { status?: number; message: string }) => {
  assert.equal(error.status, expected, error.message);
  return true;
};

/** A queue message as the consumer would hand it to the database. */
const item = (over: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => ({
  id: randomUUID(), created_at: new Date().toISOString(), report: report(over), address: address(), delete_hash: hashOf(secret()), consent: { version: 1, model: true, commercial: false }, ...more,
});
const ingest = (items: unknown[]) => sql`select public.ingest_batch(${sql.json(items as never)})`;
/** Straight into the table, for tests about figures and not about intake. */
async function insert(rows: Row[]) {
  const full = rows.map((r) => ({
    id: randomUUID(), status: 'published', received_on: r.contacted_on ?? today,
    ...report({ rating_people: r.reached_human === false ? null : 5, ...r }), comment: undefined,
  }));
  for (const { comment: _, ...row } of full) await sql`insert into public.reports ${sql(row as never)}`;
}

async function clean() {
  const ids = sql`select id from public.reports where company in ${sql(COMPANIES)}`;
  await sql`delete from intake.senders where report_id in (${ids})`;
  await sql`delete from intake.receipts where report_id in (${ids})`;
  await sql`delete from intake.comments where report_id in (${ids})`;
  await sql`delete from intake.bands where report_id in (${ids})`;
  await sql`delete from public.reports where company in ${sql(COMPANIES)}`;
  await sql`delete from public.company_snapshots where company in ${sql(COMPANIES)}`;
  for (const table of ['day_stats', 'day_weights', 'day_counts', 'dirty', 'worked']) {
    await sql`delete from ${sql(`intake.${table}`)} where company in ${sql(COMPANIES)}`;
  }
}

before(async () => {
  await fetch(INTAKE).catch(() => { throw new Error(`No intake Worker at ${INTAKE}. Run pnpm workers:dev`); });
  for (const slug of COMPANIES) {
    await sql`insert into public.companies (slug, name, industry) values (${slug}, ${slug}, 'airline')
      on conflict (slug) do nothing`;
  }
  await clean();
});
after(async () => {
  await clean();
  await sql`delete from public.companies where slug in ${sql(COMPANIES)}`;
  await sql.end();
});

test('a clean report publishes itself after scoring, and keeps private things private', async () => {
  const comment = 'Waited a while, then call 415 555 0134 worked';
  const row = await send({ comment });
  assert.deepEqual([row.status, row.comment_public], ['pending', 'Waited a while, then call [number] worked']);
  assert.equal((await db<unknown[]>(`reports?id=eq.${row.id}&select=id`)).length, 0);
  await score();
  const [shown] = await db<Row[]>(`reports?id=eq.${row.id}&select=id,comment_public`);
  assert.equal(shown.comment_public, 'Waited a while, then call [number] worked');
  const [{ comment: written }] = await sql`select comment from intake.comments where report_id = ${row.id}`;
  assert.equal(written, comment);
  assert.equal((await rowOf(row.id)).consent_model, true);
});

test('a comment that may name someone is held while the rest of the report publishes', async () => {
  const row = await send({ comment: 'My name is Jordan and nobody helped' });
  await score();
  const after = await rowOf(row.id);
  assert.deepEqual([after.status, after.comment_state, after.comment_public], ['published', 'held', null]);
  await rpc('moderate', { ids: [row.id], action: null, comments: 'drop' }, true);
  assert.equal((await rowOf(row.id)).comment_state, 'removed');
});

test('sending twice stores once, whether the form or the queue repeats', async () => {
  const id = randomUUID();
  await send({}, { id });
  assert.equal(await submit(report(), { id }), 202);
  const redelivered = item();
  await ingest([redelivered]);
  await ingest([redelivered, redelivered]);
  await sleep(2000);
  const [{ n }] = await sql`select count(*)::integer as n from public.reports where id in ${sql([id, redelivered.id])}`;
  assert.equal(n, 2);
});

test('one bad row does not sink its batch', async () => {
  const items = [item(), item({ company: 'nope' }), item({ rating_overall: 9 }), item({ contacted_on: daysAgo(400) }), item()];
  await ingest(items);
  const stored = await sql`select id from public.reports where id in ${sql(items.map((i) => i.id))}`;
  assert.deepEqual(stored.map((r) => r.id).sort(), [items[0].id, items[4].id].sort());
  const [{ n }] = await sql`select count(*)::integer as n from intake.rejects where id in ${sql(items.map((i) => i.id))}`;
  assert.equal(n, 3);
});

test('no bot test, wrong site or bad input: nothing gets in', async () => {
  assert.equal(await submit(report(), { token: '' }), 403);
  assert.equal(await submit(report(), { origin: 'https://example.com' }), 403);
  assert.equal(await submit(report(), { consent: { version: 1, publish: false, model: false, commercial: false } }), 400);
  for (const over of [
    { company: 'No Such!' }, { rating_overall: 6 }, { rating_overall: null }, { channel: 'fax' }, { contacts: 0 },
    { contacted_on: '2026-02-30' }, { contacted_hour: 24 }, { cost_usd: -1 }, { reached_human: null }, { ai_share: 'lots' }, { comment: 'x'.repeat(601) },
  ]) assert.equal(await submit(report(over), { address: address() }), 400, JSON.stringify(over).slice(0, 60));
  assert.equal(await submit(null), 400);
});

test('a filled hidden field looks accepted but stores nothing', async () => {
  const id = randomUUID();
  assert.equal(await submit(report(), { id, website: 'http://spam.example' }), 202);
  await sleep(2000);
  assert.equal(await rowOf(id), undefined);
});

test('one network is limited at the edge each minute and in the database each hour', async () => {
  const net = `2001:db8:${(process.pid % 65536).toString(16)}:${(Date.now() % 65536).toString(16)}`;
  const results = await Promise.all(Array.from({ length: 14 }, (_, i) => submit(report({ company: B }), { address: `${net}::${i + 1}` })));
  assert.equal(results.filter((s) => s === 202).length, 10, results.join(' '));
  assert.equal(results.filter((s) => s === 429).length, 4);

  const from = address();
  const many = Array.from({ length: 35 }, () => item({ company: B }, { address: from }));
  await ingest(many);
  const [{ n }] = await sql`select count(*)::integer as n from public.reports where id in ${sql(many.map((i) => i.id))}`;
  assert.equal(n, 30);
});

test('the reporter deletes with the receipt code, and nothing is left behind', async () => {
  const deleteCode = secret();
  const row = await send({ comment: 'please remove me later on' }, { deleteCode });
  const other = await send();
  await score();
  assert.equal(await remove(codeOf(deleteCode)), 202);
  await until(async () => !(await rowOf(row.id)), 'report deleted');
  for (const table of ['comments', 'bands', 'senders', 'receipts']) {
    assert.equal((await sql`select 1 from ${sql(`intake.${table}`)} where report_id = ${row.id}`).length, 0, table);
  }
  assert.equal((await sql`select 1 from intake.deletions where report_id = ${row.id}`).length, 1);
  assert.ok(await rowOf(other.id), 'only that report');
});

test('nobody deletes a report without its code', async () => {
  const deleteCode = secret();
  const row = await send({}, { deleteCode });
  await score();
  const [{ delete_hash }] = await sql`select delete_hash from intake.receipts where report_id = ${row.id}`;
  assert.equal(delete_hash, hashOf(deleteCode), 'only the hash is kept');

  // Refused at the door.
  assert.equal(await remove(codeOf(deleteCode), { token: '' }), 403);
  assert.equal(await remove(codeOf(deleteCode), { origin: 'https://example.com' }), 403);
  for (const bad of [deleteCode, codeOf(deleteCode, '2026-02-30'), codeOf(deleteCode, '0000-01-01'), codeOf('%'.repeat(64)), codeOf(''), null, { $ne: '' }]) {
    assert.equal(await remove(bad), 400, JSON.stringify(bad));
  }
  const net = address();
  const flood = await Promise.all(Array.from({ length: 14 }, () => remove(codeOf(secret()), { address: net })));
  assert.equal(flood.filter((status) => status === 429).length, 4, flood.join(' '));

  // Codes that match nothing: made up, another day, and the stored hash itself, as if it had leaked.
  const tries = [secret(), delete_hash as string].map((s) => ({ day: today, hash: hashOf(s) }));
  const [{ gone }] = await sql`select public.delete_by_code(${sql.json([...tries, { day: daysAgo(1), hash: delete_hash }])}) as gone`;
  assert.deepEqual(gone, []);

  // A report's id is public. Sending it again with another code must not attach that code, also once the id is forgotten.
  const mine = secret();
  assert.equal(await submit(report(), { id: row.id, deleteCode: mine }), 202);
  await sleep(1500);
  await sql`delete from intake.ids where id = ${row.id}`;
  assert.equal(await submit(report(), { id: row.id, deleteCode: mine }), 202);
  await until(async () => (await sql`select 1 from intake.rejects where id = ${row.id}`).length, 'second report under the same id refused');
  assert.deepEqual((await sql`select public.delete_by_code(${sql.json([{ day: today, hash: hashOf(mine) }])}) as gone`)[0].gone, []);
  assert.equal((await sql`select 1 from public.reports where id = ${row.id}`).length, 1);
  await sql`delete from intake.rejects where id = ${row.id}`;
});

test('the public cannot write, moderate, run jobs or read private columns', async () => {
  for (const name of ['ingest_votes', 'debate_figures']) await assert.rejects(rpc(name, name === 'ingest_votes' ? { items: [] } : {}));
  const denied = (error: { status?: number }) => { assert.ok([401, 403, 404].includes(error.status!), String(error.status)); return true; };
  for (const [name, body] of [
    ['ingest_batch', { items: [] }], ['archive_lot', {}], ['delete_by_code', { codes: [] }], ['score_reports', {}], ['refresh_stats', {}], ['maintain', {}],
    ['live_figures', {}], ['review_queue', {}], ['review_summary', {}], ['moderate', { ids: [], action: 'publish' }], ['take_snapshot', { facts: [] }],
  ] as const) await assert.rejects(rpc(name, body), denied, name);
  await assert.rejects(db('reports', { method: 'POST', body: { company: A } }), denied);
  await assert.rejects(db(`reports?company=eq.${A}`, { method: 'PATCH', body: { status: 'published' } }), denied);
  await assert.rejects(db(`reports?company=eq.${A}`, { method: 'DELETE' }), denied);
  await assert.rejects(db('report_features?select=id'), denied);
  for (const column of ['status', 'created_at', 'flags', 'comment_hash', 'consent_model']) await assert.rejects(db(`reports?select=${column}`), denied, column);
});

const flagsOf = async (id: string) => (await rowOf(id)).flags as string[];
const best = { rating_overall: 5, rating_access: 5, rating_speed: 5, rating_resolution: 5, rating_people: 5, rating_automation: 5 };

test('flags: shared network, extreme scores, mismatch, wait', async () => {
  await clean();
  const quiet = await send();
  const odd = await send({ rating_access: 1, rating_speed: 1, rating_resolution: 2 });
  const slow = await send({ minutes_to_human: 1440 });
  await score();
  assert.deepEqual([(await rowOf(quiet.id)).status, await flagsOf(quiet.id)], ['published', []]);
  assert.deepEqual(await flagsOf(odd.id), ['scores do not match']);
  assert.deepEqual([(await rowOf(slow.id)).status, await flagsOf(slow.id)], ['published', ['unusual wait']]);

  await clean();
  const office = address();
  const shared = [await send({}, { address: office }), await send({}, { address: office }), await send({}, { address: office })];
  const extreme = [await send(best), await send(best), await send(best)];
  await score();
  assert.deepEqual(await flagsOf(shared[0].id), ['shared network']);
  assert.deepEqual(await flagsOf(extreme[0].id), ['identical extreme scores']);
});

test('flags: copied comments, and a burst far above the usual day', async () => {
  await clean();
  const praise = 'the agent was wonderful and fixed everything for me very';
  const first = await send({ comment: `${praise} fast` });
  await score();
  const copy = await send({ company: C, comment: `${praise} quickly` });
  await score();
  assert.equal((await rowOf(first.id)).status, 'published', 'an earlier report is not unpublished by a later copy');
  assert.deepEqual(await flagsOf(copy.id), ['copied comment']);

  await clean();
  const wave = Array.from({ length: 60 }, (_, i) => item({ rating_overall: 2 + (i % 3) }));
  await ingest(wave);
  await score();
  const [{ n }] = await sql`select count(*)::integer as n from public.reports where company = ${A} and status = 'held' and 'burst' = any(flags)`;
  assert.equal(n, 60);
  const summary = await rpc<{ clusters: Row[] }>('review_summary', {}, true);
  assert.equal(summary.clusters.find((c) => c.company === A && c.flag === 'burst')!.held, 60);
});

/** Both sides of the same sum: the database rollups and the site's own code. */
async function compare(rows: Row[]) {
  await clean();
  await insert(rows);
  await refresh();
  const [s] = await sql<Row[]>`
    select reports, wait_minutes::float8 as "waitMinutes", round(quality, 2)::float8 as quality, round(agent_share, 1)::float8 as "agentShare",
      round(agent_rate, 1)::float8 as "agentRate", round(resolved_rate, 1)::float8 as "resolvedRate"
    from intake.window_stats(${A}, ${today})`;
  const site = windowStats(rows.map((r) => ({
    date: r.contacted_on, receivedOn: r.received_on ?? r.contacted_on, aiShare: r.ai_share, reachedHuman: r.reached_human,
    outcome: r.outcome, minutesToHuman: r.reached_human ? r.minutes_to_human : null, ratings: { overall: r.rating_overall },
  }) as unknown as Report), today);
  assert.deepEqual({ ...s }, site);
  return site;
}
const mixed = (n: number, over: (i: number) => Row = () => ({})) => Array.from({ length: n }, (_, i): Row =>
  report({
    contacted_on: daysAgo(i % 7), minutes_to_human: (i * 7) % 31, ai_share: 5 + ((i * 35) % 95), rating_overall: 1 + (i % 5),
    outcome: ['resolved', 'partial', 'unresolved'][i % 3], ...(i % 6 === 5 ? { reached_human: false, minutes_to_human: null, reached_by: null, rating_people: null } : {}), ...over(i),
  }));

test('no figures below ten reports on seven days', async () => {
  const nine = await compare([...mixed(9), ...mixed(1, () => ({ contacted_on: daysAgo(30) }))]);
  assert.equal(nine.reports, 9);
  assert.equal(nine.quality, null);
  assert.notEqual((await compare(mixed(10))).quality, null);
  assert.equal((await compare(mixed(12, (i) => ({ contacted_on: daysAgo(i % 6) })))).quality, null, 'six different days');
  assert.equal((await compare(mixed(40, () => ({ contacted_on: today })))).quality, null, 'one day');
});

test('NPS: from the form to the snapshot, only answers count, and one busy day cannot decide it', async () => {
  await clean();
  assert.equal((await send({ recommend: 9 })).recommend, 9);
  assert.equal((await send()).recommend, null, 'a form opened before the question existed');
  for (const recommend of [-1, 11, 4.5]) assert.equal(await submit(report({ recommend })), 400);

  const nps = async (rows: Row[]) => {
    await clean();
    await insert(rows);
    await refresh();
    return (await sql<{ nps: number | null }[]>`select round(nps, 1)::float8 as nps from intake.window_stats(${A}, ${today})`)[0].nps;
  };
  // 5 of 10 say 9 or 10, 3 say 6 or less
  const ten = [10, 9, 9, 10, 9, 8, 7, 6, 0, 3];
  const answered = mixed(10, (i) => ({ recommend: ten[i] }));
  assert.equal(await nps(answered), 20);
  assert.equal(await nps([...answered, ...mixed(20)]), 20, 'reports without an answer change nothing');
  assert.equal(await nps([...answered.slice(1), ...mixed(20)]), null, 'nine answers are too few');
  assert.equal(await nps(mixed(12, (i) => ({ recommend: 10, contacted_on: daysAgo(i % 6) }))), null, 'six different days');
  const flooded = await nps([...answered, ...mixed(50, () => ({ recommend: 0, contacted_on: daysAgo(3), received_on: daysAgo(10) }))]);
  // the flood of 50 weighs 5: (5 - 3 - 5) of 15
  assert.equal(flooded, -20);

  await nps(answered);
  await rpc('take_snapshot', { facts: [{ company: A, name: 'Test A', industry: 'airline', scoring_version: 1, availability: 50, automation_first: null, staffed_hours: null }] }, true);
  assert.equal(Number((await sql`select nps from public.company_snapshots where company = ${A} and day = ${today}`)[0].nps), 20);
});

test('one busy day cannot decide a score, and the database and the site agree', async () => {
  const honest = mixed(12, () => ({ rating_overall: 2 }));
  const flood = mixed(50, () => ({ rating_overall: 5, contacted_on: daysAgo(3), received_on: daysAgo(10), minutes_to_human: 0, reached_human: true, reached_by: 'asked', rating_people: 5 }));
  const { quality } = await compare([...honest, ...flood]);
  assert.ok(quality! < 3, `12 reports of 2 and a flood of 50 fives gave ${quality}`);
  // A company that is usually busy can have a heavier day.
  await compare([
    ...mixed(280, (i) => ({ contacted_on: daysAgo(i % 28), rating_overall: 1 + (i % 4) })),
    ...mixed(90, () => ({ contacted_on: today, rating_overall: 5 })),
  ]);
});

test('rejecting a published report corrects the days it had changed', async () => {
  await compare(mixed(12));
  await sql`insert into public.company_snapshots (company, day, scoring_version, availability, reports, quality) values (${A}, ${daysAgo(1)}, 2, 50, 11, 5)`;
  const [{ id }] = await sql`select id from public.reports where company = ${A} and received_on = ${daysAgo(1)} limit 1`;
  await rpc('moderate', { ids: [id], action: 'reject' }, true);
  await refresh();
  const [past] = await sql<Row[]>`select quality, reports, availability from public.company_snapshots where company = ${A} and day = ${daysAgo(1)}`;
  assert.equal(past.quality, null);
  assert.ok(past.reports < 11);
  assert.equal(past.availability, 50);
});

test('the modeling view never uses a snapshot from the day of the contact or later', async () => {
  const features = await db<Row[]>(`report_features?company=eq.${A}`, { secret: true });
  assert.ok(features.length > 0);
  assert.ok(features.every((f) => f.prior_day === null || String(f.prior_day) < String(f.contacted_on)));
  assert.ok(DB_URL);
});

/** Through the intake Worker, like the debate. */
const vote = (body: Record<string, unknown>, s: Sender = {}) =>
  fetch(`${INTAKE}/v1/votes`, {
    method: 'POST',
    headers: { origin: s.origin ?? SITE, 'content-type': 'application/json', 'cf-connecting-ip': s.address ?? address() },
    body: JSON.stringify({ id: randomUUID(), topic: 'pay', first: true, token: s.token ?? 'test', ...body }),
  }).then(async (r) => { await r.text(); return r.status; });
const totals = async (topic: string): Promise<[number, number]> => {
  const [row] = await sql<Row[]>`select coalesce(sum(firsts), 0)::integer as firsts, coalesce(sum(total), 0)::integer as total from intake.vote_days where topic = ${topic}`;
  return [row.firsts, row.total];
};
/** Votes leave no trace of the test behind: the rows go, and the day is counted down again. */
async function unvote(ids: string[]) {
  await sql`with gone as (delete from intake.votes where id in ${sql(ids)} returning topic, day, first)
    update intake.vote_days d set firsts = d.firsts - g.firsts, total = d.total - g.total
    from (select topic, day, count(*) filter (where first) as firsts, count(*) as total from gone group by topic, day) g
    where g.topic = d.topic and g.day = d.day`;
  await sql`delete from intake.vote_days where total = 0`;
}

test('a vote counts once, however often the site or the queue sends it, and is published', async () => {
  const before = await totals('pay');
  const [yes, no] = [randomUUID(), randomUUID()];
  try {
    for (let i = 0; i < 3; i++) assert.equal(await vote({ id: yes }), 202);
    assert.equal(await vote({ id: no, first: false }), 202);
    await until(async () => (await totals('pay'))[1] >= before[1] + 2, 'votes counted');
    await sleep(2000);
    assert.deepEqual(await totals('pay'), [before[0] + 1, before[1] + 2]);
    await fetch(`${JOBS}/__scheduled?cron=*+*+*+*+*`);
    const file = await (await fetch(`${JOBS}/v1/debate.json`)).json() as Record<string, [string, number, number][]>;
    assert.equal(file.pay.reduce((sum, [, , total]) => sum + total, 0), before[1] + 2);
    assert.deepEqual(file.pay.map(([day]) => day), file.pay.map(([day]) => day).sort());
  } finally {
    await unvote([yes, no]);
  }
});

test('one network cannot vote without end, and bad votes do not get in', async () => {
  const from = address();
  const items = Array.from({ length: 14 }, () => ({ id: randomUUID(), at: new Date().toISOString(), topic: 'testing', first: true, address: from }));
  try {
    await sql`select public.ingest_votes(${sql.json(items.slice(0, 8))})`;
    await sql`select public.ingest_votes(${sql.json(items)})`;
    assert.deepEqual(await totals('testing'), [10, 10]);
    assert.equal(await vote({}, { token: '' }), 403);
    assert.equal(await vote({}, { origin: 'https://example.com' }), 403);
    for (const over of [{ topic: 'testing' }, { first: 'yes' }, { id: '1' }]) assert.equal(await vote(over), 400, JSON.stringify(over));
    assert.deepEqual((await sql`select network from intake.votes where topic = 'testing'`).filter((r) => r.network.includes(from)), []);
  } finally {
    await unvote(items.map((i) => i.id));
  }
});

test('votes older than 30 days go, and the figures stay', async () => {
  const id = randomUUID();
  const at = new Date(Date.now() - 31 * 86_400_000).toISOString();
  await sql`select public.ingest_votes(${sql.json([{ id, at, topic: 'testing', first: true, address: address() }])})`;
  try {
    await sql`select public.maintain()`;
    assert.equal((await sql`select 1 from intake.votes where id = ${id}`).length, 0);
    assert.deepEqual(await totals('testing'), [1, 1]);
  } finally {
    await sql`delete from intake.vote_days where topic = 'testing'`;
  }
});

test('a company request is one row a company, counted once each, and a maintainer can mark it', async () => {
  const ask = (body: Record<string, unknown>) => fetch(`${INTAKE}/v1/requests`, {
    method: 'POST',
    headers: { origin: SITE, 'content-type': 'application/json', 'cf-connecting-ip': address() },
    body: JSON.stringify({ id: randomUUID(), name: 'Test-Co Wanted', site: '', token: 'test', ...body }),
  }).then(async (r) => { await r.text(); return r.status; });
  const row = async () => (await sql<Row[]>`select * from intake.company_requests where key = 'testcowanted'`)[0];
  try {
    const id = randomUUID();
    assert.equal(await ask({ id }), 202);
    assert.equal(await ask({ id }), 202);
    assert.equal(await ask({ name: ' test co  WANTED ', site: 'testco.example' }), 202);
    await until(async () => (await row())?.requests >= 2, 'request stored');
    await sleep(1500);
    const stored = await row();
    assert.deepEqual([stored.requests, stored.site, stored.status], [2, 'testco.example', 'new']);
    for (const over of [{ name: 'x' }, { name: 'x'.repeat(81) }, { id: '1' }]) assert.equal(await ask(over), 400, JSON.stringify(over));
    assert.equal(await ask({ token: '' }), 403);
    await assert.rejects(rpc('company_requests', {}), 'the public cannot read them');
    assert.ok((await rpc<Row[]>('company_requests', { state: 'new' }, true)).some((r) => r.name === stored.name));
    assert.deepEqual(await rpc('mark_company_requests', { names: ['TEST CO wanted'], state: 'planned' }, true), [stored.name]);
    assert.equal((await row()).status, 'planned');
  } finally {
    await sql`delete from intake.company_requests where key = 'testcowanted'`;
  }
});

test('filing time is added to the total of the day, once a report, and not kept with it', async () => {
  await clean();
  const total = async () => (await sql<{ reports: number; seconds: number }[]>`select coalesce(sum(reports), 0)::integer as reports, coalesce(sum(seconds), 0)::integer as seconds from intake.filing_days`)[0];
  const before = await total();
  const timed = [item({}, { seconds: 100 }), item({}, { seconds: 200 })];
  try {
    await ingest([...timed, item(), item({}, { seconds: 5 }), item({}, { seconds: 'x' }), item({ rating_overall: 9 }, { seconds: 300 })]);
    await ingest(timed);
    const after = await total();
    assert.deepEqual([after.reports - before.reports, after.seconds - before.seconds], [2, 300], 'only plausible times of stored reports, and once');
    assert.ok(!('seconds' in (await rowOf(timed[0].id))));
    const [{ figures }] = await sql<{ figures: { reports: number; seconds: number } }[]>`select public.filing_time() as figures`;
    assert.deepEqual(figures, after);
    await assert.rejects(rpc('filing_time', {}), 'only the Worker reads it');
    // the way from the form: intake Worker, queue, consumer
    const id = randomUUID();
    const response = await fetch(`${INTAKE}/v1/reports`, {
      method: 'POST',
      headers: { origin: SITE, 'content-type': 'application/json', 'cf-connecting-ip': address() },
      body: JSON.stringify({ id, report: report(), token: 'test', website: '', seconds: 150, delete_code: secret(), consent: { version: 1, publish: true, model: false, commercial: false } }),
    });
    assert.equal(response.status, 202);
    await until(() => rowOf(id), 'timed report stored');
    assert.equal((await total()).seconds - after.seconds, 150);
  } finally {
    await clean();
    await sql`delete from intake.filing_days`;
    if (before.reports) await sql`insert into intake.filing_days (day, reports, seconds) values (current_date, ${before.reports}, ${before.seconds})`;
  }
});

test('reports older than 90 days move to the archive, figures stay, and the delete code ends', async () => {
  const cron = () => fetch(`${JOBS}/__scheduled?cron=*+*+*+*+*`).catch(() => { throw new Error(`No jobs Worker at ${JOBS}. Run pnpm workers:jobs`); });
  await clean();
  const day = daysAgo(100);
  const code = secret();
  const old = [0, 1].map((i) => item(
    { company: B, contacted_on: day, ...(i ? { comment: 'My name is Jordan and nobody helped', comment_state: 'held' } : {}) },
    { created_at: `${day}T12:00:00.000Z`, ...(i ? {} : { delete_hash: hashOf(code) }) },
  ));
  await ingest(old);
  // As it stood when the reports were new: summed then, and not again.
  await sql`update public.reports set status = 'published', scored_at = now() where id in ${sql(old.map((i) => i.id))}`;
  await sql`delete from intake.dirty where company = ${B}`;
  await sql`insert into intake.day_stats values (${B}, ${day}, ${day}, 2, 2, 8, 60, 2, 2, 2, '{"12": 2}')`;
  try {
    await cron();
    await until(async () => !(await rowOf(old[0].id)), 'report archived');
    assert.ok(await rowOf(old[1].id), 'a comment waiting for a decision keeps its report');
    for (const table of ['senders', 'receipts']) assert.equal((await sql`select 1 from ${sql(`intake.${table}`)} where report_id = ${old[0].id}`).length, 0, table);
    await refresh();
    assert.equal((await sql`select n from intake.day_stats where company = ${B}`)[0].n, 2);
    assert.equal((await sql`select reports from export.archived where day = ${day}`)[0].reports, 1);
    assert.deepEqual((await sql`select public.delete_by_code(${sql.json([{ day, hash: hashOf(code) }])}) as gone`)[0].gone, []);
  } finally {
    await sql`delete from export.archived where day = ${day}`;
    await sql`delete from export.rows where report_id = ${old[0].id}`;
  }
});

test('a busy day is archived in parts, by the first digits of the report id', async () => {
  await clean();
  const day = daysAgo(101);
  const ids = ['0', '7', '7', 'f'].map((digit) => digit + randomUUID().slice(1));
  await ingest(ids.map((id) => item({ company: B, contacted_on: day }, { id, created_at: `${day}T12:00:00.000Z` })));
  await sql`update public.reports set status = 'published', scored_at = now() where id in ${sql(ids)}`;
  await sql`insert into export.archived values (${day}, 0, 1)`;
  try {
    const parts: [string, string[]][] = [];
    for (let i = 0; i < 3; i++) {
      const [lot] = await sql`select part, lines from public.archive_lot()`;
      parts.push([lot.part, (lot.lines as string).split('\n').map((line) => JSON.parse(line).id).sort()]);
    }
    assert.deepEqual(parts, [['0', [ids[0]]], ['7', [ids[1], ids[2]].sort()], ['f', [ids[3]]]]);
    assert.equal((await sql`select 1 from public.reports where id in ${sql(ids)}`).length, 0);
  } finally {
    await sql`delete from export.archived where day = ${day}`;
    await sql`delete from export.rows where report_id in ${sql(ids)}`;
  }
});
