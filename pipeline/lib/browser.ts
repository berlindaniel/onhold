/**
 * Renders a page in a real browser, for pages that JavaScript builds. Needs `pnpm exec playwright install chromium`,
 * or COLLECTOR_BROWSER_CHANNEL=chrome to use an installed Chrome. Same rules as lib/fetch.ts: callers check robots.txt
 * first, visits are spaced, and the user agent carries the collector's own name.
 */
import type { Browser } from 'playwright';
import { Disallowed, TIMEOUT_MS, USER_AGENT, politeWait, robotsAllow } from './fetch.ts';

/** Time for scripts to fill the page after it loads. */
const SETTLE_MS = 4000;
let browser: Promise<Browser> | null = null;

export interface Rendered {
  status: number | null;
  finalUrl: string;
  html: string;
  /** every host the page called, which shows which chat vendor it loads */
  hosts: string[];
}

export async function renderPage(url: string): Promise<Rendered> {
  browser ??= import('playwright').then(({ chromium }) =>
    chromium.launch({ headless: true, channel: process.env.COLLECTOR_BROWSER_CHANNEL || undefined }));
  const context = await (await browser).newContext({ locale: 'en-US' });
  try {
    // Keep the real browser UA (pages render by it) and add our token, so the visit is still identifiable.
    const tab = await context.newPage();
    const baseUa = await tab.evaluate<string>('navigator.userAgent');
    await context.setExtraHTTPHeaders({ 'user-agent': `${baseUa} ${USER_AGENT}` });
    const hosts = new Set<string>();
    tab.on('request', (req) => {
      try { hosts.add(new URL(req.url()).host); } catch { /* data: URLs */ }
    });
    await politeWait(url);
    const res = await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_MS * 2 });
    if (!(await robotsAllow(tab.url()))) throw new Disallowed(tab.url());
    await tab.waitForTimeout(SETTLE_MS);
    return { status: res?.status() ?? null, finalUrl: tab.url(), html: await tab.content(), hosts: [...hosts] };
  } finally {
    await context.close();
  }
}

export async function closeBrowser(): Promise<void> {
  if (browser) await (await browser).close();
  browser = null;
}
