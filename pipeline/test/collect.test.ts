/** The collector's pure parts: what is read off a page, what counts as a change, and which proposed facts stand. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import * as cheerio from 'cheerio';
import { extractEmails, extractOptions, extractPhones, extractSocials, extractTaskLinks, extractTextCodes, pageText } from '../lib/extract.ts';
import { changes } from '../lib/changes.ts';
import { Disallowed, politeFetch } from '../lib/fetch.ts';
import { checkQuotes } from '../lib/quotes.ts';
import type { ObservedPage } from '../schema.ts';

const $ = cheerio.load(`<body>
  <a href="mailto:Help@Example.com?subject=x">Email us</a>
  <a href="https://twitter.com/ExampleCare">X</a> <a href="https://www.facebook.com/sharer/sharer.php?u=1">Share</a>
  <a href="/refunds#form">Request a refund</a> <a href="/about">About us</a> <a href="javascript:void(0)">Cancel</a>
  <p>Text HELP to 12345. Press 0 to reach a person.</p> <p>In chat, type "agent" at any time.</p>
</body>`);
const text = pageText($);

test('reads the other ways to get help off a page', () => {
  assert.deepEqual(extractEmails($, text), ['help@example.com']);
  assert.deepEqual(extractSocials($), ['x.com/ExampleCare']);
  assert.deepEqual(extractTextCodes(text), ['12345']);
  assert.deepEqual(extractTaskLinks($, 'https://example.com/contact'), [{ task: 'refund', label: 'Request a refund', url: 'https://example.com/refunds' }]);
  assert.deepEqual(extractOptions(text), ['Press 0 to reach a person.', 'In chat, type "agent" at any time.']);
});

test('keeps a phone number apart from the text around it when the page has no whitespace', () => {
  const page = cheerio.load('<body><div>Citi Cards</div><div>1-800-555-0100</div><div>Español</div><p>Call 1-800-<b>555</b>-0101 today</p></body>');
  assert.deepEqual(extractPhones(page, pageText(page)).map((p) => p.number), ['+18005550100', '+18005550101']);
});

test('reports what was added and removed between two readings', () => {
  const before = { phones: [{ number: '+18005550100' }], emails: ['a@example.com'] } as unknown as ObservedPage;
  const after = { phones: [{ number: '+18005550101' }], emails: ['a@example.com'] } as unknown as ObservedPage;
  assert.deepEqual(changes(before, after), [{ field: 'phones', added: ['+18005550101'], removed: ['+18005550100'] }]);
  assert.deepEqual(changes(after, after), []);
});

test('drops a proposed fact whose quote is not on the page', () => {
  const facts = [{ quote: 'press 0  to reach a PERSON.' }, { quote: 'Press 9 for a manager.' }, { quote: 'a' }];
  assert.deepEqual(checkQuotes(facts, text), { kept: [facts[0]], dropped: 2 });
});

test('does not follow a redirect to a page robots.txt disallows', async () => {
  const asked: string[] = [];
  const server = createServer((req, res) => {
    asked.push(req.url!);
    if (req.url === '/robots.txt') return void res.end('User-agent: *\nDisallow: /private');
    if (req.url === '/moved') return void res.writeHead(302, { location: '/private' }).end();
    if (req.url === '/renamed') return void res.writeHead(301, { location: '/page' }).end();
    res.end('ok');
  }).listen(0);
  try {
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await assert.rejects(politeFetch(`${origin}/moved`), Disallowed);
    assert.ok(!asked.includes('/private'));
    const res = await politeFetch(`${origin}/renamed`);
    assert.equal(res.url, `${origin}/page`);
  } finally {
    server.close();
  }
});
