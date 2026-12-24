/**
 * The collector's history in the database (schema `crawl`): which pages are read and how often, what each reading
 * found, and what changed. DATABASE_URL is the hosted connection string of the collector's own login.
 */
import postgres from 'postgres';
import type { ObservedPage } from '../schema.ts';
import { changes } from './changes.ts';

export const connect = () => postgres(process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres', { max: 1, onnotice: () => {} });

/** Contact and help pages change most and matter most, so they are read daily. The rest weekly. */
export const everyDays = (url: string) => (/contact|support|help|service|phone/i.test(new URL(url).pathname) ? 1 : 7);

/** Makes the source list match the company's seed pages, and returns the ones due for a reading. */
export async function dueSources(sql: postgres.Sql, company: string, seeds: string[]): Promise<Set<string>> {
  for (const url of seeds) {
    await sql`insert into crawl.sources (company, url, every) values (${company}, ${url}, make_interval(days => ${everyDays(url)}))
              on conflict (company, url) do update set active = true`;
  }
  await sql`update crawl.sources set active = false where company = ${company} and not (url = any(${seeds}))`;
  // An hour of slack, so that a run that starts slightly early does not skip a day.
  const due = await sql<{ url: string }[]>`
    select url from crawl.sources where company = ${company} and active and (last_run_at is null or last_run_at <= now() - every + interval '1 hour')`;
  return new Set(due.map((r) => r.url));
}

export async function startRun(sql: postgres.Sql): Promise<number> {
  const [{ id }] = await sql<{ id: number }[]>`insert into crawl.runs default values returning id::integer`;
  return id;
}

export const finishRun = (sql: postgres.Sql, run: number) => sql`update crawl.runs set finished_at = now() where id = ${run}`;

/** Stores one reading and, against the last reading that worked, what changed. Returns the number of changed fields. */
export async function record(sql: postgres.Sql, run: number, company: string, page: ObservedPage): Promise<number> {
  return sql.begin(async (tx) => {
    const [source] = await tx<{ id: number }[]>`update crawl.sources set last_run_at = now() where company = ${company} and url = ${page.url} returning id::integer`;
    const [before] = await tx<{ data: ObservedPage }[]>`
      select data from crawl.observations where source_id = ${source.id} and outcome = 'ok' order by id desc limit 1`;
    const [{ id }] = await tx<{ id: number }[]>`
      insert into crawl.observations (run_id, source_id, fetched_at, outcome, status, content_hash, data)
      values (${run}, ${source.id}, ${page.fetchedAt}, ${page.outcome}, ${page.status}, ${page.contentHash}, ${tx.json(page as never)})
      returning id::integer`;
    if (page.outcome !== 'ok' || !before) return 0;
    const found = changes(before.data, page);
    for (const c of found) {
      await tx`insert into crawl.changes (source_id, observation_id, field, added, removed) values (${source.id}, ${id}, ${c.field}, ${c.added}, ${c.removed})`;
    }
    return found.length;
  }) as Promise<number>;
}
