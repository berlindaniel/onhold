/** The sitemap knows every page: a new one has to be listed or left out on purpose. */
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { LEFT_OUT, LISTED, PER_COMPANY } from '../../src/lib/pages.ts';
import { ROOT } from '../lib/io.ts';

test('every page is in the sitemap or left out on purpose, and none of them is gone', () => {
  const pages = readdirSync(join(ROOT, 'src/pages'), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.astro'))
    .map((file) => `/${file.replace(/\.astro$/, '').replace(/(^|\/)index$/, '')}/`.replace('//', '/'));
  assert.deepEqual([...LISTED, ...LEFT_OUT, PER_COMPANY].sort(), pages.sort(), 'Add the page to LISTED or LEFT_OUT in src/lib/pages.ts, or take out the one that is gone');
});
