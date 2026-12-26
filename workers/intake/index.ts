/**
 * The only way a report gets in, POST /v1/reports, the way its sender takes it out, POST /v1/deletions, the help
 * with filling it in, POST /v1/drafts, the way an answer to the AI debate gets in, POST /v1/votes, and the way to ask for a company, POST /v1/requests.
 *
 *   1. the request must come from the site
 *   2. the rate limit (approximate here, exact in the database)
 *   3. the report must match shared/report.ts
 *   4. Cloudflare Turnstile must confirm the bot test
 *   5. the comment is redacted, and the network address is sealed for the way through the queue
 *   6. the report goes on the queue, and the answer is 202 with the day it was received
 *
 * A deletion passes 1, 2 and 4 as well. The answer does not say whether the code matched.
 *
 * A draft passes 1 and 4 and a tighter limit. A story goes in, proposed answers come out (draft.ts), and nothing is
 * kept: the visitor checks the answers and sends them as a report like any other. Without ANTHROPIC_API_KEY it is off
 * and the rest works as before. The hard stop on cost is the monthly limit of the key's own workspace, in the Claude Console.
 *
 * A vote passes 1 to 4 with a limit of its own, and goes on the same queue. So does a request for a company, with the
 * limit of a report and without the sender's address.
 *
 * This Worker cannot reach the database.
 * Secrets (.dev.vars locally, `wrangler secret put` hosted): TURNSTILE_SECRET_KEY, QUEUE_KEY, ANTHROPIC_API_KEY (optional).
 * Variable: SITE_URLS, full site addresses, comma-separated.
 */
import Anthropic from '@anthropic-ai/sdk';
import { codeDay, codeSecret } from '../../shared/delete-code.ts';
import { DraftRequest, STORY_MIN_WORDS, wordCount } from '../../shared/draft.ts';
import { Deletion, Submission } from '../../shared/report.ts';
import { clean, fingerprint, redact } from '../../shared/comment.ts';
import { seal, sha256, type DeleteMessage, type Message, type RequestMessage, type VoteMessage } from '../../shared/message.ts';
import { CompanyRequest } from '../../shared/request.ts';
import { Vote } from '../../shared/vote.ts';
import { draft, type Listed } from './draft.ts';
import { SKILLS } from './skills.ts';

interface Env {
  REPORTS: Queue<Message | DeleteMessage | VoteMessage | RequestMessage>;
  LIMITER: RateLimit;
  DRAFT_LIMITER: RateLimit;
  VOTE_LIMITER: RateLimit;
  SITE_URLS: string;
  TURNSTILE_SECRET_KEY: string;
  QUEUE_KEY: string;
  ANTHROPIC_API_KEY?: string;
}

const PATHS = ['/v1/reports', '/v1/deletions', '/v1/drafts', '/v1/votes', '/v1/requests'];
const DAY = 86_400_000;

/** The site publishes its list of companies. Kept for ten minutes in a running Worker. */
let listed: { at: number; companies: Listed[] } | undefined;
async function companyList(site: string): Promise<Listed[]> {
  if (!listed || Date.now() - listed.at > 600_000) {
    const response = await fetch(new URL('names.json', site), { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Company list: ${response.status}`);
    listed = { at: Date.now(), companies: await response.json<Listed[]>() };
  }
  return listed.companies;
}

/** One home or office usually holds a whole IPv6 /64, so its addresses count as one. */
function network(address: string): string {
  if (!address.includes(':')) return address;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return mapped[1];
  const [head, tail] = address.toLowerCase().split('%')[0].split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

async function passedBotTest(token: string, secret: string, local: boolean): Promise<boolean> {
  if (!token) return false;
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json<{ success?: boolean; metadata?: { result_with_testing_key?: boolean } }>();
  // Cloudflare's published test keys accept everything. They must never guard a public site.
  if (result.metadata?.result_with_testing_key && !local) throw new Error('Turnstile test key on a public site');
  return result.success === true;
}

export default {
  async fetch(request, env): Promise<Response> {
    const origin = request.headers.get('origin') ?? '';
    const site = (env.SITE_URLS ?? '').split(',').map((url) => url.trim()).find((url) => url && new URL(url).origin === origin);
    const headers: Record<string, string> = { 'content-type': 'application/json', vary: 'origin' };
    if (site) {
      headers['access-control-allow-origin'] = origin;
      headers['access-control-allow-headers'] = 'content-type';
      headers['access-control-allow-methods'] = 'POST';
    }
    const answer = (status: number, message: string, more = {}) => new Response(JSON.stringify({ message, ...more }), { status, headers });
    const now = new Date().toISOString();
    const received = () => answer(202, 'Report received', { received_on: now.slice(0, 10) });

    const path = new URL(request.url).pathname;
    if (!PATHS.includes(path)) return answer(404, 'Not found');
    if (request.method === 'OPTIONS') return new Response(null, { status: site ? 204 : 403, headers });
    if (request.method !== 'POST') return answer(405, 'Method not allowed');
    if (!site) return answer(403, 'Origin not allowed');

    try {
      for (const name of ['TURNSTILE_SECRET_KEY', 'QUEUE_KEY'] as const) if (!env[name]) throw new Error(`Setting missing: ${name}`);
      const address = request.headers.get('cf-connecting-ip');
      if (!address) throw new Error('Visitor address missing');
      const from = network(address);
      const limiter = path === '/v1/drafts' ? env.DRAFT_LIMITER : path === '/v1/votes' ? env.VOTE_LIMITER : env.LIMITER;
      if (!(await limiter.limit({ key: from })).success) return answer(429, 'Report limit reached');

      const raw = await request.text();
      if (raw.length > 12_000) return answer(400, 'Report not readable');
      let body: unknown;
      try { body = JSON.parse(raw); } catch { return answer(400, 'Report not readable'); }
      const local = ['localhost', '127.0.0.1'].includes(new URL(site).hostname);

      if (path === '/v1/deletions') {
        const deletion = Deletion.safeParse(body);
        if (!deletion.success) return answer(400, 'Code not valid');
        const { code, token } = deletion.data;
        if (!(await passedBotTest(token, env.TURNSTILE_SECRET_KEY, local))) return answer(403, 'Bot test failed');
        await env.REPORTS.send({ delete: { day: codeDay(code), hash: await sha256(codeSecret(code)) } });
        return answer(202, 'Deletion received');
      }

      if (path === '/v1/votes') {
        const vote = Vote.safeParse(body);
        if (!vote.success) return answer(400, 'Vote not valid');
        const { id, topic, first, token } = vote.data;
        if (!(await passedBotTest(token, env.TURNSTILE_SECRET_KEY, local))) return answer(403, 'Bot test failed');
        await env.REPORTS.send({ vote: { id, at: now, topic, first, sealed: await seal(from, env.QUEUE_KEY, id) } });
        return answer(202, 'Vote received');
      }

      if (path === '/v1/requests') {
        const wanted = CompanyRequest.safeParse(body);
        if (!wanted.success) return answer(400, 'Request not valid');
        const { id, name, site: website, token } = wanted.data;
        if (!(await passedBotTest(token, env.TURNSTILE_SECRET_KEY, local))) return answer(403, 'Bot test failed');
        await env.REPORTS.send({ request: { id, at: now, name: clean(name), site: clean(website) } });
        return answer(202, 'Request received');
      }

      if (path === '/v1/drafts') {
        if (!env.ANTHROPIC_API_KEY) return answer(503, 'Drafts are off');
        const asked = DraftRequest.safeParse(body);
        if (!asked.success || wordCount(asked.data.story) < STORY_MIN_WORDS) return answer(400, 'Story not readable');
        const { story, today, token } = asked.data;
        // the visitor's date is at most a day away from ours, wherever they are
        if (Math.abs(Date.parse(today) - Date.parse(now.slice(0, 10))) > DAY) return answer(400, 'Story not readable');
        if (!(await passedBotTest(token, env.TURNSTILE_SECRET_KEY, local))) return answer(403, 'Bot test failed');
        const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0, timeout: 20_000 });
        return answer(200, 'Draft ready', { draft: await draft(client, SKILLS, await companyList(site), story, today) });
      }

      // Look accepted, do nothing.
      if ((body as { website?: unknown } | null)?.website) return received();
      const parsed = Submission.safeParse(body);
      if (!parsed.success) return answer(400, 'Report not accepted');
      const { id, report, token, delete_code, seconds, consent } = parsed.data;
      // The database refuses these too, but by then the visitor has been thanked.
      const age = Date.parse(now.slice(0, 10)) - Date.parse(report.contacted_on);
      if (age < -DAY || age > 365 * DAY) return answer(400, 'Report not accepted');
      if (!(await passedBotTest(token, env.TURNSTILE_SECRET_KEY, local))) return answer(403, 'Bot test failed');

      const written = clean(report.comment ?? '');
      const shown = written ? redact(written) : null;
      const prints = written ? fingerprint(written) : null;

      await env.REPORTS.send({
        id,
        created_at: now,
        report: {
          ...report,
          comment: written || null,
          comment_public: shown && !shown.hold ? shown.text : null,
          comment_state: shown ? (shown.hold ? 'held' : 'clean') : 'none',
          comment_hash: prints?.hash ?? null,
          comment_bands: prints?.bands ?? null,
        },
        sealed: await seal(from, env.QUEUE_KEY, id),
        delete_hash: delete_code ? await sha256(delete_code) : null,
        seconds,
        consent: { version: consent.version, model: consent.model, commercial: consent.commercial },
      });
      return received();
    } catch (error) {
      // Never the request itself: it may hold private text. A failed draft can quote the story in its message.
      console.error(path === '/v1/drafts'
        ? `Draft: ${error instanceof Error ? error.constructor.name : 'unknown'} ${error instanceof Anthropic.APIError ? error.status ?? '' : ''}`
        : error instanceof Error ? error.message : 'Unknown error');
      return answer(502, path === '/v1/drafts' ? 'Draft not made' : 'Report not sent');
    }
  },
} satisfies ExportedHandler<Env>;
