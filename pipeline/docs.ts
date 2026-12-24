/**
 * Keeps docs/ARCHITECTURE.md in step with the code.
 *
 *   node pipeline/docs.ts                  rewrite the inventory
 *   node pipeline/docs.ts --check          fail if the inventory is out of date (CI)
 *   node pipeline/docs.ts --check --since origin/main   also warn if the structure changed and the text did not
 *   node pipeline/docs.ts --hook           before a commit: rewrite and stage the inventory, then require the text
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/io.ts';

const DOC = 'docs/ARCHITECTURE.md';
const BLOCK = /<!-- inventory:start -->[\s\S]*<!-- inventory:end -->/;
/** Adding, removing or renaming one of these changes the architecture. So does editing a Worker's configuration. */
const STRUCTURE = /^(workers|shared|supabase\/migrations|\.github\/workflows)\//;
const CONFIG = /(^|\/)wrangler\.jsonc$/;

const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const list = (dir: string, match: RegExp) => (existsSync(join(ROOT, dir)) ? readdirSync(join(ROOT, dir)).filter((f) => match.test(f)).sort() : []);
const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });

/** The first sentence of a file's opening comment. */
function summary(source: string): string {
  const comment = source.match(/^(?:---\n)?\s*\/\*+([\s\S]*?)\*\//)?.[1] ?? source.match(/^(?:(?:--|#|\/\/)[^\n]*\n)+/)?.[0] ?? '';
  const text = comment.replace(/^\s*(\*|--|#|\/\/)? ?/gm, '').trim().split(/\n\s*\n/)[0].replace(/\s+/g, ' ');
  return (text.match(/^.*?\.(?=\s|$)/)?.[0] ?? text).replaceAll('|', '\\|');
}

function inventory(): string {
  const table = (title: string, head: string, rows: string[]) => [`### ${title}`, '', `| ${head} | What it is |`, '| --- | --- |', ...rows, ''];
  const workers = list('workers', /^[^.]+$/).map((name) => {
    const config = JSON.parse(read(`workers/${name}/wrangler.jsonc`).replace(/^\s*\/\/.*$/gm, ''));
    const parts = [
      ...(config.routes ?? []).map((r: { pattern: string }) => `\`${r.pattern}\``),
      ...(config.triggers?.crons ?? []).map((c: string) => `cron \`${c}\``),
      ...(config.queues?.producers ?? []).map((q: { queue: string }) => `writes \`${q.queue}\``),
      ...(config.queues?.consumers ?? []).map((q: { queue: string }) => `reads \`${q.queue}\``),
      ...(config.r2_buckets ?? []).map((b: { bucket_name: string }) => `R2 \`${b.bucket_name}\``),
      ...(config.hyperdrive ? ['database'] : []),
    ];
    return `| \`workers/${name}\` | ${summary(read(`workers/${name}/index.ts`))} (${parts.join(', ')}) |`;
  });
  const files = (dir: string, match: RegExp, describe: (source: string) => string = summary) =>
    list(dir, match).map((f) => `| \`${dir}/${f}\` | ${describe(read(`${dir}/${f}`))} |`);
  return [
    '<!-- inventory:start -->', '<!-- Written by pipeline/docs.ts. Do not edit by hand. -->', '',
    ...table('Workers', 'Worker', workers),
    ...table('Shared code', 'File', files('shared', /\.ts$/)),
    ...table('Database migrations', 'File', files('supabase/migrations', /\.sql$/)),
    ...table('Pipeline scripts', 'Script', files('pipeline', /\.ts$/)),
    ...table('Workflows', 'File', files('.github/workflows', /\.yml$/, (s) => s.match(/^name:\s*(.+)$/m)?.[1] ?? '')),
    '<!-- inventory:end -->',
  ].join('\n');
}

const flag = (name: string) => process.argv.includes(name);
const doc = read(DOC);
if (!BLOCK.test(doc)) throw new Error(`${DOC} has lost its inventory markers`);
const fresh = doc.replace(BLOCK, () => inventory());

const prose = (text: string) => text.replace(BLOCK, '').trim();
const structural = (nameStatus: string) =>
  nameStatus.split('\n').filter(Boolean).filter((line) => {
    const [status, ...names] = line.split('\t');
    return names.some((n) => (status !== 'M' && STRUCTURE.test(n)) || CONFIG.test(n));
  });
/** The document as it was at a commit, or nothing if it was not there. */
const at = (ref: string) => {
  try {
    return execFileSync('git', ['show', `${ref}:${DOC}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
};

if (flag('--check')) {
  if (fresh !== doc) {
    console.error(`${DOC} inventory is out of date. Run: pnpm docs:update`);
    process.exit(1);
  }
  const since = process.argv[process.argv.indexOf('--since') + 1];
  if (flag('--since') && structural(git('diff', '--name-status', `${since}...HEAD`)).length && prose(at(since)) === prose(doc)) {
    console.log(`::warning file=${DOC}::The structure changed but the description did not.`);
  }
} else {
  if (fresh !== doc) writeFileSync(join(ROOT, DOC), fresh);
  if (flag('--hook')) {
    // Only the inventory is added: other unstaged edits to the document stay unstaged.
    const staged = at('') || fresh;
    const next = staged.replace(BLOCK, () => inventory());
    if (next !== staged) {
      const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: ROOT, input: next, encoding: 'utf8' }).trim();
      git('update-index', '--add', '--cacheinfo', `100644,${blob},${DOC}`);
    }
    const changed = structural(git('diff', '--cached', '--name-status'));
    if (changed.length && prose(at('HEAD')) === prose(next) && !process.env.DOCS_OK) {
      console.error([
        `The architecture changed and the text of ${DOC} did not:`,
        ...changed.map((line) => `  ${line}`),
        'Update it and stage it, or commit with DOCS_OK=1 if nothing in it needs to change.',
      ].join('\n'));
      process.exit(1);
    }
  }
}
