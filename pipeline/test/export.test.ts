/**
 * What a release holds, against the local database (pnpm db:start). Builds real files and looks for anything that
 * should not be in them.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { connect } from '../lib/crawl-db.ts';
import { ROOT } from '../lib/io.ts';

const sql = connect();
const out = mkdtempSync(join(tmpdir(), 'onhold-export-'));
const COMPANY = 'export-co';
const sold = randomUUID();
const trained = randomUUID();
const unconsented = randomUUID();

async function clean() {
  const ids = sql`select id from public.reports where company like 'export-co%'`;
  await sql`delete from export.rows where report_id in (${ids})`;
  await sql`delete from public.reports where company like 'export-co%'`;
  for (const table of ['dirty', 'day_stats', 'day_weights']) await sql`delete from ${sql(`intake.${table}`)} where company like 'export-co%'`;
  await sql`delete from public.companies where slug like 'export-co%'`;
}

async function add(id: string, company: string, model: boolean, commercial: boolean, comment: string | null = null) {
  await sql`insert into public.reports (id, company, status, received_on, contacted_on, contacted_hour, request, channel, ai_share,
      reached_human, minutes_to_human, outcome, contacts, cost_usd, rating_overall, rating_access, rating_speed, rating_resolution,
      comment_public, comment_state, consent_version, consent_model, consent_commercial)
    values (${id}, ${company}, 'published', current_date, current_date - 1, 14, 'refund', 'phone', 50,
      true, 7.4, 'resolved', 1, 42.5, 4, 4, 4, 4,
      ${comment}, ${comment ? 'clean' : 'none'}, 1, ${model}, ${commercial})`;
}

function build(...more: string[]) {
  const printed = execFileSync('node', ['pipeline/export.ts', '--out', out, ...more], { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' });
  const dir = join(out, printed.match(/Release (\d+) /)![1]);
  const rows = (name: string) => readFileSync(join(dir, `${name}.jsonl`), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return { dir, rows };
}

before(async () => {
  await clean();
  for (const slug of [COMPANY, `${COMPANY}-small`]) await sql`insert into public.companies (slug, name, industry) values (${slug}, ${slug}, 'retail-tech')`;
  await add(sold, COMPANY, false, true, 'They fixed it');
  await add(trained, COMPANY, true, false);
  await add(unconsented, COMPANY, false, false, 'Do not export this');
  for (let i = 0; i < 18; i++) await add(randomUUID(), COMPANY, false, false);
  await add(randomUUID(), `${COMPANY}-small`, false, false);
  await sql`select public.refresh_stats(100000)`;
});

after(async () => {
  await clean();
  await sql.end();
  rmSync(out, { recursive: true, force: true });
});

test('a release holds only what was agreed to, coarsened, with small groups left out', () => {
  const { dir, rows } = build();
  const report = rows('report_rows').filter((r) => r.company.startsWith(COMPANY));
  assert.equal(report.length, 1);
  assert.equal(report[0].comment, 'They fixed it');
  assert.equal(report[0].day_part, 'afternoon');
  assert.equal(report[0].cost_band, '25 to 99');
  assert.notEqual(report[0].id, sold);
  for (const hidden of ['cost_usd', 'contacted_on', 'contacted_hour', 'received_on', 'consent_model', 'split']) assert.ok(!(hidden in report[0]), hidden);
  assert.equal(rows('training').filter((r) => r.company === COMPANY).length, 1);

  const days = rows('company_day');
  const { reports, resolved_rate, median_wait_minutes, rating_overall } = days.find((d) => d.company === COMPANY)!;
  assert.deepEqual({ reports, resolved_rate, median_wait_minutes, rating_overall }, { reports: 21, resolved_rate: 100, median_wait_minutes: 7.4, rating_overall: 4 });
  assert.ok(!days.some((d) => d.company === `${COMPANY}-small`));

  for (const file of readdirSync(dir)) {
    const text = readFileSync(join(dir, file), 'latin1');
    for (const secret of [sold, trained, unconsented, 'Do not export this']) assert.ok(!text.includes(secret), `${file} holds ${secret}`);
  }
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  assert.ok(manifest.datasets.report_rows.rows >= 1);
  assert.ok(existsSync(join(dir, 'report_rows.parquet')));
});

test('a deleted report is absent from the next release, and its earlier releases are known', async () => {
  const [{ export_id }] = await sql`select export_id from export.rows where report_id = ${sold}`;
  await sql`select intake.erase(${sold})`;
  const { rows } = build();
  assert.ok(!rows('report_rows').some((r) => r.id === export_id));
  const [held] = await sql`select first_release::integer as first, last_release::integer as last from export.rows where report_id = ${sold}`;
  assert.equal(held.first, held.last);
  await sql`delete from export.rows where report_id = ${sold}`;
  await sql`delete from intake.deletions where report_id = ${sold}`;
});

test('archived reports are in a release, and a release without the archive is refused', async () => {
  const folder = join(out, 'archive');
  mkdirSync(join(folder, 'reports/2000-01-01'), { recursive: true });
  const line = (id: string, consent_model: boolean) => JSON.stringify({ id: 'private-id', delete_hash: 'private-hash', release: { id, company: COMPANY, week: '1999-12-27', comment: null, consent_model, consent_commercial: true, split: 'train' } });
  writeFileSync(join(folder, 'reports/2000-01-01/ab.jsonl.gz'), gzipSync(`${line('old-1', true)}\n${line('old-2', false)}\n${JSON.stringify({ id: 'private-id', release: null })}\n`));
  await sql`insert into export.archived values ('2000-01-01', 3, 0)`;
  try {
    assert.throws(() => build(), /in the archive/);
    const { dir, rows } = build('--archive', folder);
    assert.deepEqual(rows('report_rows').filter((r) => r.id.startsWith('old-')).map((r) => [r.id, r.week]), [['old-1', '1999-12-27'], ['old-2', '1999-12-27']]);
    assert.deepEqual(rows('training').filter((r) => r.id.startsWith('old-')).map((r) => r.id), ['old-1']);
    for (const file of readdirSync(dir)) assert.ok(!readFileSync(join(dir, file), 'latin1').includes('private-'), file);
  } finally {
    await sql`delete from export.archived where day = '2000-01-01'`;
  }
});

test('the export login reads its views and nothing else', async () => {
  const readable = await sql`
    select n.nspname || '.' || c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p', 'v', 'm') and n.nspname in ('public', 'intake', 'crawl', 'export')
      and has_schema_privilege('onhold_export', n.oid, 'usage') and has_table_privilege('onhold_export', c.oid, 'select')
    order by 1`;
  // public's own grants to everyone may show too; nothing private may.
  const names = readable.map((r) => r.name as string);
  assert.deepEqual(names.filter((n) => !n.startsWith('public.')), ['export.archived', 'export.company_day', 'export.report_base', 'export.support_flows']);
  for (const name of names) assert.ok(!['public.reports'].includes(name), name);
});
