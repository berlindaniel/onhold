/**
 * Builds one release of the data products: JSONL and Parquet files, a manifest and a data card.
 *
 *   node pipeline/export.ts --dry-run          count the rows, write and record nothing
 *   node pipeline/export.ts                    write exports/<release>/
 *   node pipeline/export.ts --upload           also put the files in the private R2 bucket onhold-exports
 *   node pipeline/export.ts --out /some/dir    write there instead of exports/
 *   node pipeline/export.ts --archive <where>  add reports that have left the database: r2://onhold-archive, or a folder.
 *                                              Required once there are any.
 *
 * DATABASE_URL is the hosted connection string of the export login. Run it somewhere private: never in this
 * repository's Actions, whose logs and artifacts are public.
 * r2:// needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY: an R2 API token that can only read that bucket.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream, createWriteStream, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DuckDBInstance } from '@duckdb/node-api';
import { SCORING_VERSION } from '../src/lib/scoring.ts';
import { ROOT, parseArgs } from './lib/io.ts';
import { connect } from './lib/crawl-db.ts';

/** Raise when a column is added, removed or changes meaning. */
const SCHEMA_VERSION = 3;

const DATASETS = {
  company_day: { from: 'export.company_day', columns: '*', where: '' },
  support_flows: { from: 'export.support_flows', columns: '*', where: '' },
  report_rows: {
    from: 'export.report_base',
    columns: 'id, schema_version, company, industry, week, day_part, request, channel, ai_share, reached_human, reached_by, contacts, outcome, minutes_to_human, total_minutes, cost_band, rating_overall, rating_access, rating_speed, rating_resolution, rating_people, rating_automation, recommend, comment, consent_version',
    where: 'where consent_commercial',
    archived: 'consent_commercial',
  },
  training: { from: 'export.report_base', columns: '*', where: 'where consent_model', archived: 'consent_model' },
} satisfies Record<string, { from: string; columns: string; where: string; archived?: string }>;

/** Postgres type id to the Parquet column type. Anything else is text. */
const TYPES: Record<number, string> = {
  16: 'BOOLEAN', 20: 'BIGINT', 21: 'BIGINT', 23: 'BIGINT', 700: 'DOUBLE', 701: 'DOUBLE', 1082: 'DATE', 1184: 'TIMESTAMPTZ', 3802: 'JSON',
};

const { flags } = parseArgs();
const dryRun = flags.has('dry-run');
const outIndex = process.argv.indexOf('--out');
const out = resolve(outIndex > -1 ? process.argv[outIndex + 1] : join(ROOT, 'exports'));

async function sha256(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;
const archiveIndex = process.argv.indexOf('--archive');
const archive = archiveIndex > -1 ? process.argv[archiveIndex + 1].replace(/\/$/, '') : null;
const sql = connect();
const duck = await (await DuckDBInstance.create()).connect();
const files = quote(`${archive}/reports/*/*.jsonl.gz`);

/** The archived reports whose reporter agreed to this use, as releases show them. */
async function* archivedRows(consent: string): AsyncGenerator<Record<string, unknown>> {
  if (!archive) return;
  const result = await duck.stream(`select release::varchar from read_json(${files}, format = 'newline_delimited', columns = {release: 'JSON'})
    where (release ->> '${consent}')::boolean`);
  for await (const rows of result.yieldRowsJs()) for (const [release] of rows) yield JSON.parse(release as string) as Record<string, unknown>;
}

try {
  const [{ days }] = await sql<{ days: number }[]>`select count(*)::integer as days from export.archived`;
  if (days && !archive) throw new Error(`Reports of ${days} days are in the archive. Add --archive, or this release would be missing them.`);
  if (archive?.startsWith('r2://')) {
    const [account, key, secret] = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'].map((name) => {
      if (!process.env[name]) throw new Error(`Setting missing: ${name}`);
      return quote(process.env[name]);
    });
    await duck.run(`create secret (type r2, account_id ${account}, key_id ${key}, secret ${secret})`);
  }
  if (dryRun) {
    await sql.begin(async (tx) => {
      await tx`select export.begin_release()`;
      for (const [name, set] of Object.entries(DATASETS)) {
        const [{ n }] = await tx.unsafe(`select count(*)::integer as n from ${set.from} ${set.where}`);
        let old = 0;
        if ('archived' in set) for await (const _ of archivedRows(set.archived)) old++;
        console.log(`${name}: ${n + old} rows`);
      }
      throw new Error('dry run');
    }).catch((err: Error) => {
      if (err.message !== 'dry run') throw err;
    });
    console.log('Nothing written.');
  } else {
    // One snapshot of the database, so that the datasets of a release agree with each other.
    const [release, dir, datasets] = await sql.begin('isolation level repeatable read', async (tx) => {
      const [{ id }] = await tx<{ id: number }[]>`select export.begin_release()::integer as id`;
      const dir = join(out, String(id));
      mkdirSync(dir, { recursive: true });
      const datasets: Record<string, unknown> = {};
      for (const [name, set] of Object.entries(DATASETS)) {
        const query = `select ${set.columns} from ${set.from} ${set.where}`;
        const columns = (await tx.unsafe(`${query} limit 0`)).columns;
        const jsonl = join(dir, `${name}.jsonl`);
        const stream = createWriteStream(jsonl);
        let rows = 0;
        const write = async (row: Record<string, unknown>) => {
          rows++;
          if (!stream.write(`${JSON.stringify(row)}\n`)) await once(stream, 'drain');
        };
        for await (const batch of tx.unsafe(query).cursor(5000)) {
          for (const row of batch) {
            // Dates come back as Date objects; a date column keeps its day alone.
            for (const c of columns) if (c.type === 1082 && row[c.name]) row[c.name] = row[c.name].toISOString().slice(0, 10);
            await write(row);
          }
        }
        if ('archived' in set) {
          for await (const row of archivedRows(set.archived)) await write(Object.fromEntries(columns.map((c) => [c.name, row[c.name] ?? null])));
        }
        stream.end();
        await once(stream, 'finish');
        const types = columns.map((c) => `${quote(c.name)}: ${quote(TYPES[c.type] ?? 'VARCHAR')}`).join(', ');
        const parquet = join(dir, `${name}.parquet`);
        await duck.run(`copy (select * from read_json(${quote(jsonl)}, format = 'newline_delimited', columns = {${types}})) to ${quote(parquet)} (format parquet)`);
        datasets[name] = {
          rows,
          jsonl: { bytes: statSync(jsonl).size, sha256: await sha256(jsonl) },
          parquet: { bytes: statSync(parquet).size, sha256: await sha256(parquet) },
        };
        console.log(`${name}: ${rows} rows`);
      }
      return [id, dir, datasets] as const;
    }) as unknown as [number, string, Record<string, unknown>];

    const [{ consent }] = await sql<{ consent: number[] }[]>`select to_json(coalesce(array_agg(distinct consent_version), '{}')) as consent from export.report_base`;
    const manifest = { release, built_at: new Date().toISOString(), schema_version: SCHEMA_VERSION, scoring_version: SCORING_VERSION, consent_versions: consent, datasets };
    writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    writeFileSync(join(dir, 'DATA-CARD.md'), dataCard(release));
    await sql`select export.finish_release(${release}, ${sql.json(manifest as never)})`;
    console.log(`Release ${release} in ${dir}`);

    if (flags.has('upload')) {
      const names = [...Object.keys(DATASETS).flatMap((n) => [`${n}.jsonl`, `${n}.parquet`]), 'DATA-CARD.md', 'manifest.json'];
      for (const name of names) {
        execFileSync('pnpm', ['exec', 'wrangler', 'r2', 'object', 'put', `onhold-exports/${release}/${name}`, '--file', join(dir, name), '--remote'], { cwd: ROOT, stdio: 'inherit' });
      }
      rmSync(dir, { recursive: true });
      console.log(`Uploaded release ${release} and removed the local copy`);
    }
  }
} finally {
  await sql.end();
}

function dataCard(release: number): string {
  return `# Onhold data, release ${release}

## What it is
Reports by members of the public about contacting a company's customer support, and cited facts about how each company runs that support.

| Dataset | One row | Rows included |
| --- | --- | --- |
| company_day | a company and a day | published reports, days with 20 or more |
| support_flows | a version of a company's support facts | all |
| report_rows | a report | reporter agreed to sale as de-identified data |
| training | a report, with what was known about the company before that week | reporter agreed to model training |

A row of training may be passed on only if its consent_commercial is true.

## Read before use
- Reporters choose themselves. People with a bad experience are likely over-represented; nothing here is a sample of all contacts.
- Reports are not verified against company records or against the reporter's identity. Each passed a bot test and automatic checks for fake reports.
- company_day weighs reports as the site does: a day far busier than usual for a company counts for less than its number of reports.
- Dates are the week, times the part of day, costs a band. Comments have contact details and account numbers removed by rules, which can miss things: names especially.
- Do not try to identify a reporter or join rows to other data about people.
- Deleted reports are absent from every later release. Replace earlier releases when asked to.
- Buying data has no effect on any score, weight or moderation decision.
`;
}
