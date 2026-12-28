/**
 * Draws the picture beside every shared link: photographs the pages under dist/preview/ and leaves only the pictures. Run it after a build.
 *
 *   pnpm build && pnpm previews
 *
 * Needs `pnpm exec playwright install chromium`, or PREVIEW_BROWSER=chrome to use an installed Chrome.
 */
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';
import { ROOT } from './lib/io.ts';

const DIST = join(ROOT, 'dist');
const PAGES = join(DIST, 'preview');
const TYPES: Record<string, string> = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

if (!existsSync(PAGES)) throw new Error('dist/preview/ is missing. Run `pnpm build` first.');
const names = readdirSync(PAGES, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url!, 'http://localhost').pathname));
  const file = join(DIST, path.endsWith('/') ? `${path}index.html` : path);
  if (!existsSync(file)) return void response.writeHead(404).end();
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
const browser = await chromium.launch({ channel: process.env.PREVIEW_BROWSER || undefined });
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const name of names) {
    await tab.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/preview/${name}/`, { waitUntil: 'load' });
    await tab.evaluate('document.fonts.ready');
    await tab.screenshot({ path: join(PAGES, `${name}.png`) });
  }
} finally {
  await browser.close();
  server.close();
}
for (const name of names) rmSync(join(PAGES, name), { recursive: true });
console.log(`${names.length} previews in dist/preview/`);
