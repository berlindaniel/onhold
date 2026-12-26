/**
 * Every minute: score new reports, rebuild the figures that changed, write the files the site reads, and move
 * reports older than 90 days to the archive.
 * Once a day: housekeeping and every file again.
 * Visitors read those files from here; they never reach the database.
 *
 *   GET /v1/companies.json          every company's 30-day figures
 *   GET /v1/companies/<slug>.json   one company: figures, recent reports, what worked
 *   GET /v1/debate.json             the AI debate: answers per question and day
 *   GET /v1/filing.json             how long reports take to fill in: how many were timed, and their seconds together
 */
import postgres from 'postgres';

interface Env {
  HYPERDRIVE: Hyperdrive;
  FILES: R2Bucket;
  /** Private. reports/<day received>/<all, or the first digits of the report id>.jsonl.gz */
  ARCHIVE: R2Bucket;
}

const DAILY = '23 3 * * *';
const SCORE_BATCH = 5000;
/** Scoring stops after this long, so that a backlog does not run into the next minute. */
const SCORE_MS = 40_000;
/** Of about 5,000 reports. Enough for 5 million a day in a few hours of runs. */
const ARCHIVE_LOTS = 20;

async function publish(env: Env, sql: postgres.Sql, changed: string[] | null) {
  // The list holds every company, without report lists.
  const all = await sql<{ company: string; body: Record<string, unknown> }[]>`select company, body from public.live_figures(null, 0)`;
  const put = (key: string, body: unknown) => env.FILES.put(key, JSON.stringify(body), { httpMetadata: { contentType: 'application/json' } });
  const full = await sql<{ company: string; body: Record<string, unknown> }[]>`
    select company, body from public.live_figures(${changed}::text[])`;
  for (const { company, body } of full) await put(`v1/companies/${company}.json`, body);
  await put('v1/companies.json', all.map(({ body: { recent: _, worked: __, ...figures } }) => figures));
}

/** Votes per question and day, and the time reports take. Written when they have changed. */
async function publishTotals(env: Env, sql: postgres.Sql) {
  const [totals] = await sql<Record<'debate' | 'filing', unknown>[]>`select public.debate_figures() as debate, public.filing_time() as filing`;
  for (const [name, figures] of Object.entries(totals)) {
    const [key, body] = [`v1/${name}.json`, JSON.stringify(figures)];
    const before = await env.FILES.get(key);
    if (before && (await before.text()) === body) continue;
    await env.FILES.put(key, body, { httpMetadata: { contentType: 'application/json' } });
  }
}

const archived = (day: string, part: string) => `reports/${day}/${part}.jsonl.gz`;
async function readLines(env: Env, key: string): Promise<string[]> {
  const file = await env.ARCHIVE.get(key);
  if (!file) return [];
  return (await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).text()).split('\n').filter(Boolean);
}
async function writeLines(env: Env, key: string, lines: string[]) {
  if (!lines.length) return env.ARCHIVE.delete(key);
  const zipped = new Response(`${lines.join('\n')}\n`).body!.pipeThrough(new CompressionStream('gzip'));
  await env.ARCHIVE.put(key, await new Response(zipped).arrayBuffer(), { httpMetadata: { contentType: 'application/gzip' } });
}

/** Moves one lot. False when there was none. */
async function archive(env: Env, sql: postgres.Sql): Promise<boolean> {
  // The file is written before the rows are gone for good. If either fails, a later run does this lot again.
  return sql.begin(async (tx) => {
    const [lot] = await tx<{ day: string; part: string; lines: string }[]>`select day::text as day, part, lines from public.archive_lot()`;
    if (!lot) return false;
    const key = archived(lot.day, lot.part);
    const idOf = (line: string) => (JSON.parse(line) as { id: string }).id;
    const lines = lot.lines.split('\n');
    // Reports decided on late join a file that is already there.
    const before = await readLines(env, key);
    const ids = new Set(before.length ? lines.map(idOf) : []);
    await writeLines(env, key, [...before.filter((line) => !ids.has(idOf(line))), ...lines]);
    return true;
  });
}

export default {
  async scheduled(controller, env, ctx): Promise<void> {
    const sql = postgres(env.HYPERDRIVE.connectionString, { max: 1, fetch_types: false });
    try {
      const daily = controller.cron === DAILY;
      if (daily) await sql`select public.maintain()`;
      for (const stop = Date.now() + SCORE_MS; Date.now() < stop; ) {
        const [{ n }] = await sql<{ n: number }[]>`select public.score_reports(${SCORE_BATCH}) as n`;
        if (n < SCORE_BATCH) break;
      }
      const [{ changed }] = await sql<{ changed: string[] }[]>`select to_json(public.refresh_stats()) as changed`;
      if (daily || changed.length) await publish(env, sql, daily ? null : changed);
      for (let lots = 0; lots < ARCHIVE_LOTS && (await archive(env, sql)); ) lots++;
      await publishTotals(env, sql);
    } finally {
      ctx.waitUntil(sql.end());
    }
  },

  async fetch(request, env): Promise<Response> {
    const headers = { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' };
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    const key = new URL(request.url).pathname.slice(1);
    const file = /^v1\/(companies\.json|debate\.json|filing\.json|companies\/[a-z0-9-]+\.json)$/.test(key) ? await env.FILES.get(key) : null;
    return file
      ? new Response(file.body, { headers: { ...headers, 'content-type': 'application/json', etag: file.httpEtag } })
      : new Response(null, { status: 404, headers: { 'access-control-allow-origin': '*' } });
  },
} satisfies ExportedHandler<Env>;
