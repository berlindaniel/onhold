/**
 * Settings for the local backend. `pnpm db:start` runs both steps.
 *
 *   node pipeline/db-env.ts --workers     before the start: .dev.vars for the Workers
 *   node pipeline/db-env.ts               after it: .env.development.local, so `pnpm dev` and the scripts can reach it
 *
 * Only `astro dev` reads the second file; `pnpm build` never does, so a local address cannot end up in a published site.
 * Both files are ignored by git. The Turnstile keys are Cloudflare's published test keys, which accept everything.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/io.ts';

if (process.argv.includes('--workers')) {
  const intake = join(ROOT, 'workers/intake/.dev.vars');
  const consumer = join(ROOT, 'workers/consumer/.dev.vars');
  if (!existsSync(intake) || !existsSync(consumer)) {
    const queueKey = randomBytes(32).toString('hex');
    const head = '# Local test settings. Written by pnpm db:start, ignored by git.';
    const write = (path: string, lines: string[]) => writeFileSync(path, [head, ...lines, ''].join('\n'), { mode: 0o600 });
    const sites = 'http://localhost:4321/,http://localhost:4399/';
    write(intake, [`SITE_URLS=${sites}`, 'TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA', `QUEUE_KEY=${queueKey}`]);
    write(consumer, [`QUEUE_KEY=${queueKey}`]);
    console.log('Wrote workers/intake/.dev.vars and workers/consumer/.dev.vars with test settings');
  }
  process.exit(0);
}

const raw = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const status = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as Record<string, string>;
const url = status.API_URL;
const open = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
const secret = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;
if (!url || !open || !secret) throw new Error(`Local database gave no address or keys. Fields seen: ${Object.keys(status).join(', ')}`);
writeFileSync(join(ROOT, '.env.development.local'), [
  '# Local database only. Written by pnpm db:start, ignored by git.',
  `PUBLIC_SUPABASE_URL=${url}`,
  `PUBLIC_SUPABASE_KEY=${open}`,
  `SUPABASE_SECRET_KEY=${secret}`,
  'PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA',
  'PUBLIC_INTAKE_URL=http://localhost:8787',
  'PUBLIC_LIVE_URL=http://localhost:8788',
  // the site offers to read a told story only when the local Worker has a model key for it
  `PUBLIC_DICTATION=${/^ANTHROPIC_API_KEY=\S/m.test(readFileSync(join(ROOT, 'workers/intake/.dev.vars'), 'utf8')) ? 'on' : 'off'}`,
  '',
].join('\n'), { mode: 0o600 });
console.log(`Wrote .env.development.local for ${url}`);
