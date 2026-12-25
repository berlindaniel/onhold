/**
 * How the collector reads the web. Every script that fetches a company page uses this, so the rules hold everywhere:
 * an honest user agent, robots.txt obeyed, one request per host every REQUEST_GAP_MS.
 */
import { isAllowed, parseRobots } from './robots.ts';
import { sleep } from './io.ts';

export const USER_AGENT = process.env.COLLECTOR_USER_AGENT ?? 'support-facts-collector/0.1 (public contact-page checker)';
export const TIMEOUT_MS = 20_000;
export const BLOCKED_STATUS = [401, 403, 429, 451];
const ROBOTS_TOKEN = 'support-facts-collector';
const REQUEST_GAP_MS = 1500;
const REDIRECT_STATUS = [301, 302, 303, 307, 308];
const MAX_REDIRECTS = 10;

const lastHit = new Map<string, number>();
const robotsCache = new Map<string, ReturnType<typeof parseRobots> | null>();

/** Waits until this host may be asked again. */
export async function politeWait(url: string): Promise<void> {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + REQUEST_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

/** robots.txt disallows the page, or a page it redirected to. */
export class Disallowed extends Error {
  constructor(url: string) {
    super(`robots.txt disallows ${url}`);
  }
}

async function request(url: string, accept: string, redirect: 'follow' | 'manual'): Promise<Response> {
  await politeWait(url);
  return fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept, 'accept-language': 'en-US,en;q=0.9' },
    redirect,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** Fetches a page. The caller checks robots.txt for the address it asks for; every address it redirects to is checked here. */
export async function politeFetch(url: string, accept = 'text/html,application/xhtml+xml'): Promise<Response> {
  let at = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await request(at, accept, 'manual');
    const next = REDIRECT_STATUS.includes(res.status) ? res.headers.get('location') : null;
    if (!next) return res;
    at = new URL(next, at).href;
    if (!(await robotsAllow(at))) throw new Disallowed(at);
  }
  throw new Error(`more than ${MAX_REDIRECTS} redirects`);
}

export async function robotsAllow(url: string): Promise<boolean> {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    try {
      const res = await request(`${u.origin}/robots.txt`, 'text/plain', 'follow');
      // No readable robots.txt means no stated restriction (RFC 9309 §2.3.1)
      robotsCache.set(u.origin, res.ok ? parseRobots(await res.text(), ROBOTS_TOKEN) : null);
    } catch {
      robotsCache.set(u.origin, null);
    }
  }
  const rules = robotsCache.get(u.origin);
  return rules ? isAllowed(rules, u.pathname + u.search) : true;
}
