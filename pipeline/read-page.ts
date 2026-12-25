/**
 * Read one page the way the collector does and print its text, so a researcher can
 * quote facts from pages that refuse ordinary fetch tools but allow an honest crawler.
 *
 *   node pipeline/read-page.ts <url>                 print all text chunks
 *   node pipeline/read-page.ts <url> 'refund|cancel' only chunks matching the pattern
 *   node pipeline/read-page.ts <url> --links [...]   print the page's links instead: label, then address
 *   node pipeline/read-page.ts <url> --browser [...] render it first, for a page built by JavaScript
 *
 * Same rules as collect.ts: honest user agent, robots.txt obeyed, refusals respected.
 */
import * as cheerio from 'cheerio';
import { looksLikeBotWall, pageText } from './lib/extract.ts';
import { closeBrowser, renderPage } from './lib/browser.ts';
import { politeFetch, robotsAllow } from './lib/fetch.ts';
import { parseArgs } from './lib/io.ts';

const { flags, slugs: [url, pattern = '.'] } = parseArgs();
if (!url) {
  console.error("usage: node pipeline/read-page.ts <url> [pattern] [--links] [--browser]");
  process.exit(1);
}
if (!(await robotsAllow(url))) {
  console.error('robots.txt disallows this path. Not fetched.');
  process.exit(2);
}

async function load(): Promise<{ status: number | null; finalUrl: string; html: string }> {
  if (flags.has('browser')) return renderPage(url).finally(closeBrowser);
  const res = await politeFetch(url);
  return { status: res.status, finalUrl: res.url, html: await res.text() };
}
const loaded = await load().catch((err: Error) => {
  console.error(`Not read: ${err.message.split('\n')[0]}`);
  process.exit(3);
});
const { status, finalUrl, html } = loaded;
console.log(`HTTP ${status} ${finalUrl}`);
if (status === null || status >= 400 || looksLikeBotWall(html, pageText(cheerio.load(html)))) {
  console.error('Refused or missing. Leave it alone and use another source.');
  process.exit(3);
}

const $ = cheerio.load(html);
console.log(`TITLE ${$('title').first().text().trim()}`);
const re = new RegExp(pattern, 'i');
const seen = new Set<string>();
const print = (line: string) => {
  if (seen.has(line) || !re.test(line)) return;
  seen.add(line);
  console.log(`- ${line}`);
};

if (flags.has('links')) {
  $('a[href]').each((_, el) => {
    const label = ($(el).text().trim() || $(el).attr('aria-label') || '').replace(/\s+/g, ' ');
    const href = $(el).attr('href')!;
    if (!label || href.startsWith('#') || href.startsWith('javascript:')) return;
    try { print(`${label} -> ${new URL(href, finalUrl).href}`); } catch { /* not an address */ }
  });
} else {
  $('script,style,noscript,svg,template,iframe,nav,header,footer').remove();
  // Break after block and inline boxes so text from separate elements does not run together.
  $('p,li,div,h1,h2,h3,h4,h5,td,th,br,section,a,span,button,dt,dd').each((_, el) => {
    $(el).append(' \u00b6 ');
  });
  for (const chunk of $('body').text().replace(/\s+/g, ' ').split('\u00b6')) {
    const t = chunk.trim();
    if (t.length >= 4 && t.length <= 900) print(t);
  }
}
if (seen.size === 0) console.log('(nothing matched; the page may be built by JavaScript: try --browser)');
