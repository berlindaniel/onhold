/** Reading and checking reports sent as GitHub issues. No network: pnpm test. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueFlags, similarity, type IssueReport } from '../lib/issue-flags.ts';
import { parseIssue } from '../lib/report-issue.ts';

const body = (over: Record<string, string> = {}) => Object.entries({
  Company: 'Delta', Request: 'refund', Channel: 'phone', 'Automation share': '40', 'Reached a person': 'yes', Outcome: 'resolved', Contacts: '1',
  'Rating: Overall experience': '4', 'Date of contact': '2026-12-20', ...over,
}).map(([k, v]) => `### ${k}\n\n${v}\n`).join('\n');
const meta = (over = {}) => ({ number: 7, url: null, receivedOn: '2026-12-23', body: body(over) });

let number = 100;
const make = ({ ratings, text = null, receivedOn = '2026-12-23', ...over }: Partial<IssueReport> & { ratings?: number[]; text?: string | null; receivedOn?: string } = {}): IssueReport => {
  const [overall, access, speed, resolution, people, automation] = ratings ?? [4, 3, 4, 5, 4, 2];
  return {
    number: number++, author: `user${number}`, slug: 'delta', published: false,
    report: { receivedOn, text, ratings: { overall, access, speed, resolution, people, automation } } as unknown as IssueReport['report'], ...over,
  };
};
const old = { authorCreatedAt: '2020-01-01T00:00:00Z', lastEditedAt: null, now: '2026-12-23T12:00:00Z' };

test('contact dates outside the last 365 days are refused', () => {
  for (const date of ['2027-06-01', '2025-01-01', '2026-13-45']) {
    assert.ok(parseIssue(meta({ 'Date of contact': date })).problems?.some((p) => p.includes('Date of contact')), date);
  }
  assert.ok(!parseIssue(meta()).problems?.some((p) => p.includes('Date of contact')));
});

test('an ordinary report has no flags', () => {
  assert.deepEqual(issueFlags(make(), [make(), make({ slug: 'chase' })], old), { stop: [], look: [] });
});

test('one account cannot publish twice for a company in 30 days', () => {
  const own = make({ author: 'a' });
  assert.equal(issueFlags(own, [make({ author: 'a', published: true, receivedOn: '2026-12-01' })], old).stop.length, 1);
  assert.equal(issueFlags(own, [make({ author: 'a', published: true, receivedOn: '2026-11-01' })], old).stop.length, 0);
  assert.equal(issueFlags(own, [make({ author: 'a', published: true, slug: 'chase' })], old).stop.length, 0);
  assert.deepEqual(issueFlags(own, [make({ author: 'a' })], old).look, ['several reports by same account within 30 days']);
});

test('a fresh edit stops publishing, a new account needs a look', () => {
  assert.deepEqual(issueFlags(make(), [], { ...old, lastEditedAt: '2026-12-23T11:55:00Z' }).stop, ['edited in last 10 minutes']);
  assert.deepEqual(issueFlags(make(), [], { ...old, lastEditedAt: '2026-12-23T11:45:00Z' }).stop, []);
  assert.deepEqual(issueFlags(make(), [], { ...old, authorCreatedAt: '2026-12-10T00:00:00Z' }).look, ['account newer than 30 days']);
});

test('burst, copied comment and identical extreme scores', () => {
  assert.deepEqual(issueFlags(make(), Array.from({ length: 5 }, () => make()), old).look, ['burst']);
  assert.deepEqual(issueFlags(make(), Array.from({ length: 4 }, () => make()), old).look, []);
  // Waiting reports from earlier days do not raise the usual level.
  const waiting = Array.from({ length: 90 }, () => make({ receivedOn: '2026-12-10' }));
  assert.deepEqual(issueFlags(make(), [...waiting, ...Array.from({ length: 5 }, () => make())], old).look, ['burst']);
  const text = 'the agent was wonderful and fixed everything';
  assert.deepEqual(issueFlags(make({ text: `${text} fast` }), [make({ text: `${text} quickly`, slug: 'chase' })], old).look, ['copied comment']);
  const five = { ratings: [5, 5, 5, 5, 5, 5] };
  assert.deepEqual(issueFlags(make(five), [make(five), make(five)], old).look, ['identical extreme scores']);
  assert.ok(similarity('refund took three weeks and four calls', 'gate agent rebooked me in minutes') < 0.3);
});
