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

const lastHit = new Map<string, number>();
const robotsCache = new Map<string, ReturnType<typeof parseRobots> | null>();

/** Waits until this host may be asked again. */
export async function politeWait(url: string): Promise<void> {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + REQUEST_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

export async function politeFetch(url: string, accept = 'text/html,application/xhtml+xml'): Promise<Response> {
  await politeWait(url);
  return fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept, 'accept-language': 'en-US,en;q=0.9' },
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

export async function robotsAllow(url: string): Promise<boolean> {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    try {
      const res = await politeFetch(`${u.origin}/robots.txt`, 'text/plain');
      // No readable robots.txt means no stated restriction (RFC 9309 §2.3.1)
      robotsCache.set(u.origin, res.ok ? parseRobots(await res.text(), ROBOTS_TOKEN) : null);
    } catch {
      robotsCache.set(u.origin, null);
    }
  }
  const rules = robotsCache.get(u.origin);
  return rules ? isAllowed(rules, u.pathname + u.search) : true;
}
