/**
 * How fast the local database takes in, scores and sums reports. Writes to its own company and removes it again.
 *
 *   node pipeline/bench-db.ts [reports]     default 100000
 *
 * A laptop figure for spotting slow queries. It does not stand in for a load test of the hosted system.
 */
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';

const sql = postgres('postgresql://postgres:postgres@127.0.0.1:54322/postgres', { onnotice: () => {}, max: 8 });
const total = Number(process.argv[2] ?? 100_000);
const COMPANY = 'bench-co';
const BATCH = 100;

const item = () => {
  const rating = () => 1 + Math.floor(Math.random() * 5);
  const comment = Math.random() < 0.3 ? `report ${randomUUID()} about waiting on hold for a long time` : null;
  return {
    id: randomUUID(), created_at: new Date().toISOString(), delete_hash: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''), consent: { version: 1, model: true, commercial: true },
    address: randomUUID(),
    report: {
      company: COMPANY, contacted_on: new Date(Date.now() - Math.random() * 20 * 86_400_000).toISOString().slice(0, 10), contacted_hour: 12,
      request: 'refund', channel: 'phone', ai_share: 50, reached_human: true, minutes_to_human: Math.floor(Math.random() * 60), reached_by: 'asked',
      outcome: 'resolved', contacts: 1, total_minutes: 30, cost_usd: 0, rating_overall: rating(), rating_access: rating(), rating_speed: rating(),
      rating_resolution: rating(), rating_people: rating(), rating_automation: rating(),
      comment, comment_public: comment, comment_state: comment ? 'clean' : 'none',
      comment_hash: comment ? randomUUID() : null, comment_bands: comment ? Array.from({ length: 8 }, (_, i) => `${i}:${Math.floor(Math.random() * 1e9)}`) : null,
    },
  };
};
const timed = async (name: string, work: () => Promise<unknown>, rows = total) => {
  const start = performance.now();
  await work();
  const seconds = (performance.now() - start) / 1000;
  console.log(`${name.padEnd(10)} ${seconds.toFixed(1)} s  ${Math.round(rows / seconds)} reports/s`);
};
/** Disk used per report, table and indexes together, by how long the rows are kept. */
async function sizes(n: number) {
  const rows = await sql<{ name: string; bytes: number }[]>`
    select case when i.inhrelid is null then n.nspname || '.' || c.relname else 'public.reports' end as name, sum(pg_total_relation_size(c.oid))::float8 as bytes
    from pg_class c join pg_namespace n on n.oid = c.relnamespace left join pg_inherits i on i.inhrelid = c.oid
    where c.relkind = 'r' and (i.inhparent = 'public.reports'::regclass or n.nspname = 'intake' and c.relname in ('ids', 'senders', 'receipts', 'comments', 'bands'))
    group by 1 order by 2 desc`;
  for (const { name, bytes } of rows) console.log(`${name.padEnd(18)} ${Math.round(bytes / n)} bytes a report`);
}
async function clean() {
  for (const table of ['senders', 'receipts', 'comments', 'bands']) {
    await sql`delete from ${sql(`intake.${table}`)} where report_id in (select id from public.reports where company = ${COMPANY})`;
  }
  await sql`delete from intake.ids where id in (select id from public.reports where company = ${COMPANY})`;
  await sql`delete from public.reports where company = ${COMPANY}`;
  for (const table of ['day_stats', 'day_weights', 'day_counts', 'dirty', 'worked']) await sql`delete from ${sql(`intake.${table}`)} where company = ${COMPANY}`;
  await sql`delete from public.companies where slug = ${COMPANY}`;
}

await clean();
// Rows of earlier runs still take up disk until this, and would be counted as this run's.
for (const table of ['public.reports', 'intake.ids', 'intake.senders', 'intake.receipts', 'intake.comments', 'intake.bands']) await sql`vacuum full ${sql(table)}`;
try {
  await sql`insert into public.companies (slug, name, industry) values (${COMPANY}, ${COMPANY}, 'airline')`;
  // A usual day as busy as this run, or the burst rule would hold every report and nothing would be summed.
  await sql`insert into intake.day_counts (company, day, reports, published)
    select ${COMPANY}, current_date - n, ${total}, ${total} from generate_series(1, 55) n`;
  await sql`insert into intake.day_weights (company, received_on, raw) select ${COMPANY}, current_date - n, ${total} from generate_series(1, 55) n`;
  // On empty tables the planner picks plans that get slower with every row. A live database is analyzed as it fills.
  await sql`select public.ingest_batch(${sql.json(Array.from({ length: 2000 }, item) as never)})`;
  await sql`analyze`;
  let left = total;
  await timed('ingest', () => Promise.all(Array.from({ length: 8 }, async () => {
    while (left > 0) {
      const n = Math.min(BATCH, left);
      left -= n;
      await sql`select public.ingest_batch(${sql.json(Array.from({ length: n }, item) as never)})`;
    }
  })));
  await sql`analyze`;
  await timed('score', async () => {
    for (;;) if ((await sql`select public.score_reports(5000) as n`)[0].n < 5000) break;
  });
  await timed('rollup', () => sql`select public.refresh_stats(1000)`);
  await timed('read', () => sql`select * from public.live_figures(array[${COMPANY}])`);
  const [{ n }] = await sql`select count(*)::integer as n from public.reports where company = ${COMPANY}`;
  const [{ published }] = await sql`select count(*)::integer as published from public.reports where company = ${COMPANY} and status = 'published'`;
  console.log(`${n} stored, ${published} published`);
  await sizes(n);
} finally {
  await clean();
  await sql.end();
}
