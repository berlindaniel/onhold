/**
 * Collector: fetch each company's seed pages and record what is on them.
 *
 *   node pipeline/collect.ts                 all companies
 *   node pipeline/collect.ts delta chase     only these
 *   node pipeline/collect.ts --dry-run       fetch and print, write nothing
 *   node pipeline/collect.ts --db            also keep history and changes in the database (DATABASE_URL)
 *   node pipeline/collect.ts --db --due      read only the pages whose turn it is: contact pages daily, the rest weekly
 *   node pipeline/collect.ts --shard 1/4     one quarter of the companies, so that runs can go side by side
 *   node pipeline/collect.ts --browser       render pages in a real browser (needs `pnpm exec playwright install chromium`,
 *                                            or COLLECTOR_BROWSER_CHANNEL=chrome to use an installed Chrome)
 *   node pipeline/collect.ts --report out.md also write the drift report as Markdown
 *
 * Rules the collector keeps:
 *   - identifies itself honestly (COLLECTOR_USER_AGENT, default below) and never imitates a browser
 *   - obeys robots.txt
 *   - one request per host at a time, spaced out (pipeline/lib/fetch.ts)
 *   - a refusal (401/403/429, challenge page) is recorded as "blocked" and left alone
 *   - raw HTML is never stored; only extracted observations with a short context string
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { CompanyFile, ObservedFile, type ObservedPage } from './schema.ts';
import { companySlugs, parseArgs, paths, readJson, readJsonIfExists, writeJson } from './lib/io.ts';
import {
  detectChatVendors, detectSignals, extractEmails, extractHoursMentions, extractOptions, extractPhones, extractSocials, extractTaskLinks,
  extractTextCodes, looksLikeBotWall, pageText,
} from './lib/extract.ts';
import { BLOCKED_STATUS, TIMEOUT_MS, USER_AGENT, politeFetch, politeWait, robotsAllow } from './lib/fetch.ts';
import { connect, dueSources, finishRun, record, startRun } from './lib/crawl-db.ts';
import { driftReport } from './lib/drift.ts';

const { flags, slugs: requested } = parseArgs();
const dryRun = flags.has('dry-run');
const useBrowser = flags.has('browser');
const reportIndex = process.argv.indexOf('--report');
const reportPath = reportIndex > -1 ? process.argv[reportIndex + 1] : null;
const shardIndex = process.argv.indexOf('--shard');
const shard = shardIndex > -1 ? process.argv[shardIndex + 1] : null;
const [shardNo, shardOf] = (shard ?? '1/1').split('/').map(Number);
if (!(shardOf >= 1 && shardNo >= 1 && shardNo <= shardOf)) throw new Error('--shard takes i/n, e.g. 1/4');
if (flags.has('due') && !flags.has('db')) throw new Error('--due needs --db: the database remembers when each page was read');
const targets = requested.filter((s) => s !== reportPath && s !== shard);

const emptyPage = (url: string, via: ObservedPage['via']): ObservedPage => ({
  url,
  finalUrl: null,
  fetchedAt: new Date().toISOString(),
  status: null,
  outcome: 'error',
  via,
  title: null,
  contentHash: null,
  phones: [],
  hoursMentions: [],
  emails: [],
  socials: [],
  textCodes: [],
  taskLinks: [],
  options: [],
  chatVendors: [],
  signals: { liveChat: false, virtualAssistant: false, callback: false, textSupport: false, tty: false, community: false },
  note: null,
});

function observe(page: ObservedPage, html: string, extraHaystack = ''): ObservedPage {
  const $ = cheerio.load(html);
  const text = pageText($);
  if (looksLikeBotWall(html, text)) {
    return { ...page, outcome: 'blocked', note: 'Served a challenge page instead of content' };
  }
  return {
    ...page,
    outcome: 'ok',
    title: $('title').first().text().replace(/\s+/g, ' ').trim() || null,
    contentHash: createHash('sha256').update(text).digest('hex').slice(0, 16),
    phones: extractPhones($, text),
    hoursMentions: extractHoursMentions(text),
    emails: extractEmails($, text),
    socials: extractSocials($),
    textCodes: extractTextCodes(text),
    taskLinks: extractTaskLinks($, page.finalUrl ?? page.url),
    options: extractOptions(text),
    chatVendors: detectChatVendors(`${html}\n${extraHaystack}`),
    signals: detectSignals(text),
    note: text.length < 400 ? 'Very little text; page is probably rendered by JavaScript (try --browser)' : null,
  };
}

async function collectHttp(url: string): Promise<ObservedPage> {
  const page = emptyPage(url, 'http');
  try {
    const res = await politeFetch(url);
    page.status = res.status;
    page.finalUrl = res.url;
    if (BLOCKED_STATUS.includes(res.status)) return { ...page, outcome: 'blocked', note: `HTTP ${res.status}` };
    if (!res.ok) return { ...page, outcome: 'error', note: `HTTP ${res.status}` };
    return observe(page, await res.text());
  } catch (err) {
    return { ...page, outcome: 'error', note: err instanceof Error ? err.message : String(err) };
  }
}

/* Browser mode renders JavaScript-built pages and sees which chat hosts the page calls. */
// Held in an object so the launch inside fetchWithBrowser is visible to the cleanup at the end.
const browserState: { promise: Promise<any> | null } = { promise: null };
async function collectBrowser(url: string): Promise<ObservedPage> {
  const page = emptyPage(url, 'browser');
  try {
    browserState.promise ??= (async () => {
      // @ts-ignore optional dependency, installed only when browser mode is wanted
      const { chromium } = await import('playwright');
      // COLLECTOR_BROWSER_CHANNEL=chrome uses an installed Chrome instead of Playwright's own Chromium.
      return chromium.launch({ headless: true, channel: process.env.COLLECTOR_BROWSER_CHANNEL || undefined });
    })();
    const browser = await browserState.promise;
    const context = await browser.newContext({ locale: 'en-US' });
    // Keep the real browser UA (pages render by it) and add our token, so the visit is still identifiable.
    const tab = await context.newPage();
    const baseUa: string = await tab.evaluate('navigator.userAgent');
    await context.setExtraHTTPHeaders({ 'user-agent': `${baseUa} ${USER_AGENT}` });
    const hosts = new Set<string>();
    tab.on('request', (req: any) => {
      try { hosts.add(new URL(req.url()).host); } catch { /* data: URLs */ }
    });
    await politeWait(url);
    const res = await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_MS * 2 });
    await tab.waitForTimeout(4000);
    page.status = res?.status() ?? null;
    page.finalUrl = tab.url();
    const html: string = await tab.content();
    await context.close();
    if (page.status && BLOCKED_STATUS.includes(page.status)) return { ...page, outcome: 'blocked', note: `HTTP ${page.status}` };
    return observe(page, html, [...hosts].join('\n'));
  } catch (err) {
    return { ...page, outcome: 'error', note: err instanceof Error ? err.message.split('\n')[0] : String(err) };
  }
}

async function collectCompany(slug: string, seeds: string[]): Promise<ObservedFile> {
  const pages: ObservedPage[] = [];
  for (const url of seeds) {
    if (!(await robotsAllow(url))) {
      pages.push({ ...emptyPage(url, useBrowser ? 'browser' : 'http'), outcome: 'disallowed', note: 'robots.txt disallows this path' });
      continue;
    }
    pages.push(useBrowser ? await collectBrowser(url) : await collectHttp(url));
  }
  return { slug, runAt: new Date().toISOString(), pages };
}

const mark = { ok: 'ok      ', blocked: 'BLOCKED ', disallowed: 'ROBOTS  ', error: 'ERROR   ' } as const;

const all = companySlugs();
const run = (targets.length ? targets : all).filter((_, i) => i % shardOf === shardNo - 1);
const unknown = targets.filter((s) => !all.includes(s));
if (unknown.length) {
  console.error(`No company file for: ${unknown.join(', ')}`);
  process.exit(1);
}

console.log(`Collector ${useBrowser ? '(browser)' : '(http)'}${dryRun ? ' DRY RUN' : ''} as "${USER_AGENT}"\n`);
const tally = { ok: 0, blocked: 0, disallowed: 0, error: 0 };
// A dry run touches the database no more than the files.
const sql = flags.has('db') && !dryRun ? connect() : null;
const runId = sql ? await startRun(sql) : 0;
let changed = 0;
for (const slug of run) {
  const { seeds } = CompanyFile.parse(readJson(paths.company(slug)));
  const due = sql ? await dueSources(sql, slug, seeds) : null;
  const observed = await collectCompany(slug, flags.has('due') && due ? seeds.filter((url) => due.has(url)) : seeds);
  if (!observed.pages.length) continue;
  if (sql) for (const page of observed.pages) changed += await record(sql, runId, slug, page);
  for (const p of observed.pages) {
    tally[p.outcome]++;
    const detail = p.outcome === 'ok'
      ? `${p.phones.length} numbers, ${p.hoursMentions.length} hours lines, vendors: ${p.chatVendors.map((v) => v.vendor).join(', ') || 'none'}`
      : (p.note ?? '');
    console.log(`${slug.padEnd(16)} ${mark[p.outcome]} ${p.url}\n${' '.repeat(26)}${detail}`);
  }
  if (!dryRun) {
    // A run where nothing could be read keeps the last good observations instead of erasing them.
    const prior = readJsonIfExists<ObservedFile>(paths.observed(slug));
    // Pages not due this time keep what the file already says about them.
    const merged = seeds.flatMap((url) => {
      const p = observed.pages.find((q) => q.url === url);
      const before = prior?.pages.find((q) => q.url === url && q.outcome === 'ok');
      if (!p) return prior?.pages.filter((q) => q.url === url) ?? [];
      return [p.outcome !== 'ok' && before ? { ...before, note: `Last read ${before.fetchedAt.slice(0, 10)}; latest attempt: ${p.outcome}` } : p];
    });
    writeJson(paths.observed(slug), ObservedFile.parse({ ...observed, pages: merged }));
  }
}
if (browserState.promise) await (await browserState.promise).close();
if (sql) {
  await finishRun(sql, runId);
  await sql.end();
  console.log(`\nDatabase: run ${runId}, ${changed} changed fields`);
}

console.log(`\nPages: ${tally.ok} read, ${tally.blocked} blocked, ${tally.disallowed} disallowed by robots.txt, ${tally.error} errors`);

const report = driftReport(run);
console.log(`\n${report}`);
if (reportPath) writeFileSync(reportPath, report + '\n');
