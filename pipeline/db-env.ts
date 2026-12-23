/**
 * Settings for the local backend. `pnpm db:start` runs both steps.
 *
 *   node pipeline/db-env.ts --functions   before the start: supabase/functions/.env, for the report function
 *   node pipeline/db-env.ts               after it: .env.development.local, so `pnpm dev` and the scripts can reach it
 *
 * Only `astro dev` reads the second file; `pnpm build` never does, so a local address cannot end up in a published site.
 * Both files are ignored by git. The Turnstile keys are Cloudflare's published test keys, which accept everything.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/io.ts';

if (process.argv.includes('--functions')) {
  const path = join(ROOT, 'supabase/functions/.env');
  if (!existsSync(path)) {
    writeFileSync(path, [
      '# Local test settings. Written by pnpm db:start, ignored by git.',
      'SITE_URLS=http://localhost:4321/onhold/,http://localhost:4399/onhold/',
      'TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA',
      `EMAIL_HASH_KEY=${randomBytes(32).toString('hex')}`,
      'MAIL_FROM=reports@onhold.test',
      'MAILPIT_URL=http://supabase_inbucket_onhold:8025',
      '',
    ].join('\n'), { mode: 0o600 });
    console.log('Wrote supabase/functions/.env with test settings');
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
  '',
].join('\n'), { mode: 0o600 });
console.log(`Wrote .env.development.local for ${url}`);
