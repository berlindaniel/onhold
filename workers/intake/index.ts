/**
 * The only way a report gets in, POST /v1/reports, and the way its sender takes it out, POST /v1/deletions.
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
 * This Worker cannot reach the database.
 * Secrets (.dev.vars locally, `wrangler secret put` hosted): TURNSTILE_SECRET_KEY, QUEUE_KEY.
 * Variable: SITE_URLS, full site addresses, comma-separated.
 */
import { codeDay, codeSecret } from '../../shared/delete-code.ts';
import { Deletion, Submission } from '../../shared/report.ts';
import { clean, fingerprint, redact } from '../../shared/comment.ts';
import { seal, sha256, type DeleteMessage, type Message } from '../../shared/message.ts';

interface Env {
  REPORTS: Queue<Message | DeleteMessage>;
  LIMITER: RateLimit;
  SITE_URLS: string;
  TURNSTILE_SECRET_KEY: string;
  QUEUE_KEY: string;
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
    if (path !== '/v1/reports' && path !== '/v1/deletions') return answer(404, 'Not found');
    if (request.method === 'OPTIONS') return new Response(null, { status: site ? 204 : 403, headers });
    if (request.method !== 'POST') return answer(405, 'Method not allowed');
    if (!site) return answer(403, 'Origin not allowed');

    try {
      for (const name of ['TURNSTILE_SECRET_KEY', 'QUEUE_KEY'] as const) if (!env[name]) throw new Error(`Setting missing: ${name}`);
      const address = request.headers.get('cf-connecting-ip');
      if (!address) throw new Error('Visitor address missing');
      const from = network(address);
      if (!(await env.LIMITER.limit({ key: from })).success) return answer(429, 'Report limit reached');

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

      // Look accepted, do nothing.
      if ((body as { website?: unknown } | null)?.website) return received();
      const parsed = Submission.safeParse(body);
      if (!parsed.success) return answer(400, 'Report not accepted');
      const { id, report, token, delete_code, consent } = parsed.data;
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
        consent: { version: consent.version, model: consent.model, commercial: consent.commercial },
      });
      return received();
    } catch (error) {
      // Never the request itself: it may hold private text.
      console.error(error instanceof Error ? error.message : 'Unknown error');
      return answer(502, 'Report not sent');
    }
  },
} satisfies ExportedHandler<Env>;
