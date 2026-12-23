/**
 * Small client for the Supabase REST API. Settings come from the environment, or from
 * .env.development.local, which `pnpm db:start` writes for the local database.
 *
 *   PUBLIC_SUPABASE_URL   address of the API
 *   PUBLIC_SUPABASE_KEY   publishable key: submit reports, read published data
 *   SUPABASE_SECRET_KEY   secret key: snapshots and moderation. Never prefix it with PUBLIC_.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, sleep } from './io.ts';

const envFile = join(ROOT, '.env.development.local');
if (!process.env.PUBLIC_SUPABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);

export const DB_URL = process.env.PUBLIC_SUPABASE_URL?.replace(/\/$/, '') ?? '';
export const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(DB_URL);

export class DbError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** use the secret key instead of the publishable one */
  secret?: boolean;
  headers?: Record<string, string>;
}

/** One request to /rest/v1. Reads are retried twice on a timeout, rate limit or server error; writes never are. */
export async function db<T = unknown>(path: string, { method = 'GET', body, secret = false, headers = {} }: Options = {}): Promise<T> {
  const key = secret ? process.env.SUPABASE_SECRET_KEY : process.env.PUBLIC_SUPABASE_KEY;
  if (!DB_URL || !key) throw new Error('Database settings missing. Local setup: pnpm db:start');
  const attempts = method === 'GET' ? 3 : 1;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${DB_URL}/rest/v1/${path}`, {
        method,
        headers: { apikey: key, 'content-type': 'application/json', ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      const text = await response.text();
      if (response.ok) return (text ? JSON.parse(text) : null) as T;
      let message = text;
      try { message = JSON.parse(text).message ?? text; } catch { /* not JSON */ }
      throw new DbError(response.status, message);
    } catch (error) {
      const retry = !(error instanceof DbError) || error.status === 429 || error.status >= 500;
      if (!retry || attempt >= attempts) throw error;
      await sleep(attempt * 1000);
    }
  }
}

/** Every row of a query, in pages. The query must have a stable `order`. */
export async function all<T>(path: string, secret = false): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (;;) {
    const page = await db<T[]>(`${path}&limit=${size}&offset=${rows.length}`, { secret });
    rows.push(...page);
    if (page.length < size) return rows;
  }
}
