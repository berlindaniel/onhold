/**
 * Read one page the way the collector does and print its text, so a researcher can
 * quote facts from pages that refuse ordinary fetch tools but allow an honest crawler.
 *
 *   node pipeline/read-page.ts <url>                 print all text chunks
 *   node pipeline/read-page.ts <url> 'refund|cancel' only chunks matching the pattern
 *
 * Same rules as collect.ts: honest user agent, robots.txt obeyed, refusals respected.
 */
import * as cheerio from 'cheerio';
import { isAllowed, parseRobots } from './lib/robots.ts';

const USER_AGENT = process.env.COLLECTOR_USER_AGENT ?? 'support-facts-collector/0.1 (public contact-page checker)';
const [url, pattern = '.'] = process.argv.slice(2);
if (!url) {
  console.error('usage: node pipeline/read-page.ts <url> [pattern]');
  process.exit(1);
}

const headers = { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-US,en;q=0.9' };
const target = new URL(url);

try {
  const robots = await fetch(`${target.origin}/robots.txt`, { headers, signal: AbortSignal.timeout(15_000) });
  if (robots.ok && !isAllowed(parseRobots(await robots.text(), 'support-facts-collector'), target.pathname + target.search)) {
    console.error('robots.txt disallows this path. Not fetched.');
    process.exit(2);
  }
} catch {
  /* no readable robots.txt: no stated restriction */
}

const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(25_000) });
console.log(`HTTP ${res.status} ${res.url}`);
if (!res.ok) {
  console.error('Refused or missing. Leave it alone and use another source.');
  process.exit(3);
}

const $ = cheerio.load(await res.text());
console.log(`TITLE ${$('title').first().text().trim()}`);
$('script,style,noscript,svg,template,iframe,nav,header,footer').remove();
// Break after block and inline boxes so text from separate elements does not run together.
$('p,li,div,h1,h2,h3,h4,h5,td,th,br,section,a,span,button,dt,dd').each((_, el) => {
  $(el).append(' \u00b6 ');
});
const text = $('body').text().replace(/\s+/g, ' ').replace(/(\u00b6\s*)+/g, '\u00b6');
const re = new RegExp(pattern, 'i');
const seen = new Set<string>();
for (const chunk of text.split('\u00b6')) {
  const t = chunk.trim();
  if (t.length < 4 || t.length > 900 || !re.test(t) || seen.has(t)) continue;
  seen.add(t);
  console.log(`- ${t}`);
}
if (seen.size === 0) console.log('(no matching text; the page may be built by JavaScript)');
