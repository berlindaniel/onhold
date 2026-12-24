import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clean, fingerprint, redact } from '../../shared/comment.ts';

test('invisible characters are removed', () => {
  assert.equal(clean('  a\u001b[2K\u200b\u202eb\u0007c  '), 'a [2K b c');
});

test('contact details and codes are blanked', () => {
  const { text, hold } = redact('Call me at (415) 555-0134 or jo.smith+x@example.com, booking ABC12X, see https://x.example/a');
  assert.equal(text, 'Call me at [number] or [email], booking [code], see [link]');
  assert.equal(hold, false);
  assert.equal(redact('card 4111 1111 1111 1111').text, 'card [number]');
});

test('ordinary comments pass unchanged', () => {
  for (const text of ['Waited 45 minutes, refund of $1,250.00 in 3 days', 'Flight UA328 moved. Agent was kind.', 'Called 2 times in December 2026']) {
    assert.deepEqual(redact(text), { text, hold: false }, text);
  }
});

test('possible names and identifiers are held', () => {
  for (const text of ['My name is Jordan', 'spoke with Priya about it', 'Mr. Lopez hung up', 'zip 94110', 'lives at 12 Oak Street']) {
    assert.equal(redact(text).hold, true, text);
  }
});

test('near copies share a band, different comments do not', () => {
  const a = fingerprint('the agent was wonderful and fixed everything for me very fast')!;
  const b = fingerprint('the agent was wonderful and fixed everything for me very quickly')!;
  const c = fingerprint('held for an hour then the bot disconnected the call twice in a row')!;
  assert.equal(fingerprint('The agent was WONDERFUL, and fixed everything for me very fast!')!.hash, a.hash);
  assert.ok(a.bands.some((band) => b.bands.includes(band)));
  assert.ok(!a.bands.some((band) => c.bands.includes(band)));
  assert.equal(fingerprint('great'), null);
});
