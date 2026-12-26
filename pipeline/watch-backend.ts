/**
 * Is anything on the backend waiting for a person? The daily watch (.github/workflows/watch.yml) runs this and keeps one GitHub
 * issue open while something is. That issue and its log are public, so this names kinds of work, never numbers, companies or text.
 *
 *   PUBLIC_SUPABASE_URL=... SUPABASE_SECRET_KEY=... node pipeline/watch-backend.ts
 *
 * Changes nothing. Fails when reports are not being scored, which means that the jobs Worker has stopped.
 */
import { appendFileSync } from 'node:fs';
import { db } from './lib/db.ts';

const rpc = <T>(name: string, body: unknown) => db<T>(`rpc/${name}`, { method: 'POST', body, secret: true });
const since = new Date(Date.now() - 30 * 60_000).toISOString();
const [stuck, review, wanted] = await Promise.all([
  db<unknown[]>(`reports?select=id&status=eq.pending&created_at=lt.${since}&limit=1`, { secret: true }),
  rpc<{ held: number; held_comments: number; refused_day: number }>('review_summary', {}),
  rpc<unknown[]>('company_requests', { state: 'new' }),
]);

const waiting = [
  review.held || review.held_comments ? 'Reports are waiting for a review: `pnpm review-reports`' : '',
  review.refused_day ? 'The database refused reports in the last day. The reasons are in `intake.rejects`.' : '',
  wanted.length ? 'People asked for new companies: `pnpm company-requests`' : '',
].filter(Boolean).map((line) => `- ${line}`).join('\n');
console.log(waiting || 'Nothing is waiting.');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `known=true\nwaiting<<END\n${waiting}\nEND\n`);
if (stuck.length) {
  console.error('Reports have waited more than 30 minutes to be scored. Look at the logs of the jobs Worker.');
  process.exitCode = 1;
}
