/**
 * Reads the pages behind the tap-by-tap guides again and lists every button name that is no longer on its page.
 * Companies rename buttons, and a guide that names an old one leaves people stuck.
 *
 *   node pipeline/check-steps.ts           every company
 *   node pipeline/check-steps.ts delta     one company
 *
 * It changes nothing. Pages are read by the collector's rules (lib/fetch.ts). Exits 1 when a name is missing.
 */
import * as cheerio from 'cheerio';
import { closeBrowser, renderPage } from './lib/browser.ts';
import { looksLikeBotWall, pageText } from './lib/extract.ts';
import { politeFetch, robotsAllow } from './lib/fetch.ts';
import { companySlugs, parseArgs, paths, readJson } from './lib/io.ts';
import { plain } from './lib/quotes.ts';
import { CompanyFile } from './schema.ts';

const { slugs } = parseArgs();

/** The text of a page, rendered when the plain page does not hold the names. Null: it cannot be read. */
async function read(url: string, names: string[]): Promise<string | null> {
  const text = (html: string) => { const words = pageText(cheerio.load(html)); return looksLikeBotWall(html, words) ? '' : plain(words); };
  if (!(await robotsAllow(url))) return null;
  try {
    const res = await politeFetch(url);
    const words = res.ok ? text(await res.text()) : '';
    if (words && names.every((name) => words.includes(plain(name)))) return words;
    return text((await renderPage(url)).html) || words || null;
  } catch {
    return null;
  }
}

let missing = 0;
let unread = 0;
const queue = slugs.length ? slugs : companySlugs();
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let slug = queue.shift(); slug; slug = queue.shift()) {
    const f = CompanyFile.parse(readJson(paths.company(slug)));
    for (const task of f.tasks) for (const path of task.paths) {
      const names = path.steps.flatMap((step) => step.label ?? []);
      if (!names.length) continue;
      const pages = await Promise.all(path.sources.map((id) => read(f.sources[id].url, names)));
      if (pages.every((page) => page === null)) { unread++; console.log(`unread   ${slug}: ${task.label}`); continue; }
      const gone = names.filter((name) => !pages.some((page) => page?.includes(plain(name))));
      missing += gone.length;
      for (const name of gone) console.log(`missing  ${slug}: ${task.label}: "${name}"`);
    }
  }
}));
await closeBrowser();
console.log(`\n${missing} names missing, ${unread} guides whose pages could not be read`);
process.exit(missing ? 1 : 0);
