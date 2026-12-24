/**
 * Copies the curated company files into crawl.facts, one row per version. Run after a change to data/companies.
 *
 *   node pipeline/load-facts.ts             load what changed
 *   node pipeline/load-facts.ts --dry-run   say what would change
 */
import { createHash } from 'node:crypto';
import { CompanyFile } from './schema.ts';
import { companySlugs, parseArgs, paths, readJson } from './lib/io.ts';
import { connect } from './lib/crawl-db.ts';

const dryRun = parseArgs().flags.has('dry-run');
const sql = connect();
try {
  const current = new Map((await sql<{ company: string; hash: string }[]>`select company, hash from crawl.facts where until_at is null`).map((r) => [r.company, r.hash]));
  let changed = 0;
  for (const slug of companySlugs()) {
    const body = CompanyFile.parse(readJson(paths.company(slug)));
    const hash = createHash('sha256').update(JSON.stringify(body)).digest('hex');
    const before = current.get(slug);
    current.delete(slug);
    if (before === hash) continue;
    changed++;
    console.log(`${slug}: ${before ? 'new version' : 'first version'}`);
    if (dryRun) continue;
    await sql.begin(async (tx) => {
      await tx`update crawl.facts set until_at = now() where company = ${slug} and until_at is null`;
      await tx`insert into crawl.facts (company, hash, body) values (${slug}, ${hash}, ${tx.json(body as never)})`;
    });
  }
  // What is left has no file any more.
  for (const slug of current.keys()) {
    changed++;
    console.log(`${slug}: removed`);
    if (!dryRun) await sql`update crawl.facts set until_at = now() where company = ${slug} and until_at is null`;
  }
  console.log(`${changed} ${dryRun ? 'would change' : 'changed'}`);
} finally {
  await sql.end();
}
