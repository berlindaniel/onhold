import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clockAnswers, digits, stale, worth } from '../../src/lib/clock.ts';
import { companies } from '../../src/lib/data.ts';
import { TOPICS } from '../../src/lib/debate.ts';
import { ENOUGH, MAX_AGE, MIN_VOTES, START, count, history, path, withOwn, type VoteDays } from '../../src/lib/poll.ts';
import { TOPIC_IDS } from '../../shared/vote.ts';
import { MIN_TIMED, average, estimate, questions } from '../../src/lib/filing.ts';
import { recent, type Filed } from '../../src/lib/filed.ts';
import { findings } from '../../src/lib/findings.ts';
import { APART, ROUNDS, deal, players } from '../../src/lib/rounds.ts';

const all = companies();
const MINUTE = 60_000;

test('the hold clock reads and values a wait', () => {
  assert.deepEqual([0, 7_900, 760_000, 3_725_000].map(digits), ['0:00', '0:07', '12:40', '1:02:05']);
  assert.equal(worth(60 * MINUTE), '$38.10');
  assert.equal(worth(0), '$0.00');
});

test('a stopped clock answers only what it measured', () => {
  const from = new Date(2026, 11, 25, 23, 50).getTime();
  const base = { company: 'delta', name: 'Delta', from, to: from + 22.6 * MINUTE };
  const start = { channel: 'phone', contacted_on: '2026-12-25', contacted_hour: 23 };
  assert.deepEqual(clockAnswers({ ...base, person: true }), { ...start, reached_human: true, minutes_to_human: 23 });
  // someone who gave up reached nobody, so there is no wait to a person
  assert.deepEqual(clockAnswers({ ...base, person: false }), { ...start, reached_human: false });
});

test('a clock nobody stopped is forgotten after a day', () => {
  const clock = { company: null, name: null, from: 0 };
  assert.equal(stale(clock, 1440 * MINUTE), false);
  assert.equal(stale(clock, 1441 * MINUTE), true);
});

test('every game asks fair questions about facts on the site', () => {
  const field = players(all);
  for (let game = 0; game < 400; game++) {
    const rounds = deal(field);
    assert.equal(rounds.length, ROUNDS);
    const seen = rounds.flatMap((r) => (r.kind === 'who' ? [r.company.slug] : r.pair.map((p) => p.slug)));
    assert.equal(new Set(seen).size, seen.length, 'no company twice');
    for (const r of rounds) {
      if (r.kind === 'who') { assert.equal(r.answer, r.company.phone); continue; }
      const value = (slug: string) => { const p = r.pair.find((x) => x.slug === slug)!; return r.kind === 'reach' ? p.score : p.money!; };
      const other = r.pair.find((p) => p.slug !== r.answer)!.slug;
      assert.ok(value(r.answer) - value(other) >= APART[r.kind]);
    }
  }
});

test('every figure in the debate has a source', () => {
  for (const topic of TOPICS) {
    const source = topic.survey?.source ?? topic.news?.source;
    assert.match(source!.url, /^https:\/\//, topic.id);
    if (topic.survey) assert.ok(topic.survey.share > 0 && topic.survey.share < 100);
  }
  assert.deepEqual(TOPICS.map((topic) => topic.id), [...TOPIC_IDS]);
});

test('a debate line starts at the survey and moves with every answer', () => {
  const day = (n: number) => new Date(Date.parse(START) + n * 86_400_000).toISOString().slice(0, 10);
  const votes: VoteDays = [[day(1), 10, 10], [day(3), 0, 90]];
  const line = history(42, votes, day(4));
  assert.deepEqual(line.map((p) => p.day), [0, 1, 2, 3, 4].map(day));
  assert.deepEqual(line.map((p) => p.votes), [0, 10, 10, 100, 100]);
  assert.equal(line[0].share, 42);
  // the survey has lost a little weight by the next day, so these are rounded
  const near = (share: number | null, want: number) => assert.ok(Math.abs(share! - want) < 0.5, `${share} is not near ${want}`);
  near(line[1].share, (42 + 10) / 110 * 100);
  near(line[2].share, line[1].share!);
  near(line[4].share, 26); // a hundred answers weigh as much as the survey
});

test('a question without a survey waits for enough answers', () => {
  const line = history(null, [[START, MIN_VOTES - 1, MIN_VOTES - 1]], START);
  assert.equal(line[0].share, null);
  assert.equal(path(line), '');
  assert.equal(history(null, [[START, 8, MIN_VOTES]], START)[0].share, 80);
});

test('a visitor’s own answer shows before the published file holds it', () => {
  const published: VoteDays = [[START, 3, 5]];
  assert.deepEqual(withOwn(published, true, START), [[START, 4, 6]]);
  assert.deepEqual(withOwn(published, false, '2026-12-25'), [[START, 3, 5], ['2026-12-25', 0, 1]]);
  assert.equal(count(withOwn([], true, START)), 1);
  // the server's day can be ahead of the visitor's
  assert.deepEqual(withOwn([['2026-12-26', 1, 1]], true, '2026-12-25'), [['2026-12-26', 2, 2]]);
});

test('newer answers count more, and old ones drop out once there are enough new ones', () => {
  const day = (n: number) => new Date(Date.parse(START) + n * 86_400_000).toISOString().slice(0, 10);
  const at = (votes: VoteDays, n: number, survey: number | null = null) => history(survey, votes, day(n))[n].share!;
  // the same number of answers each way, 100 days apart: the newer ones lead
  assert.ok(at([[day(0), 200, 200], [day(100), 0, 200]], 100) < 40);
  // halfway to the age limit an answer has half its weight
  assert.equal(Math.round(at([[day(0), 400, 400], [day(MAX_AGE / 2), 0, 200]], MAX_AGE / 2)), 50);
  // past the limit it is gone, and so is the survey
  assert.equal(at([[day(0), 500, 500], [day(MAX_AGE), 0, ENOUGH]], MAX_AGE, 90), 0);
  // too few new ones: the older ones stay, the newest of them first
  assert.equal(Math.round(at([[day(MAX_AGE), 0, 20]], MAX_AGE, 90)), 72);
  assert.equal(at([], MAX_AGE * 3, 42), 42);
  assert.equal(Math.round(at([[day(0), 50, 50], [day(5), 0, 60]], MAX_AGE * 2)), 40);
  // what a day showed does not change later
  const votes: VoteDays = [[day(3), 9, 30], [day(200), 80, 90]];
  assert.deepEqual(history(42, votes, day(400)).slice(0, 200), history(42, votes.slice(0, 1), day(199)));
});

test('findings are shares of what a source confirms', () => {
  const found = findings(all);
  const confirmed = all.filter((c) => c.facts.chat.available && c.door.chat !== 'unknown');
  assert.equal(found.aiFirst, Math.round((confirmed.filter((c) => c.door.chat === 'ai').length / confirmed.length) * 100));
});

test('the time to file a report is an estimate until enough reports have been timed', () => {
  assert.equal(questions(), 17);
  assert.equal(estimate(), 3);
  assert.equal(average(null), null);
  assert.equal(average({ reports: MIN_TIMED - 1, seconds: 4000 }), null);
  assert.equal(average({ reports: MIN_TIMED, seconds: MIN_TIMED * 130 }), 2);
  assert.equal(average({ reports: MIN_TIMED, seconds: MIN_TIMED * 21 }), 1, 'never zero minutes');
});

test('your reports covers 90 days of filing, newest contact first', () => {
  const on = (day: string, contacted_on = day): Filed => ({
    key: day, day, contacted_on, company: 'delta', request: 'refund', channel: 'phone', reached_human: true, minutes_to_human: 75, outcome: 'partial', rating_overall: 4,
  });
  const now = Date.parse('2026-12-26T20:00:00Z');
  const days = (...filed: Filed[]) => recent(filed, now).map(({ day }) => day);
  assert.deepEqual(days(on('2026-09-27'), on('2026-12-26'), on('2026-09-26')), ['2026-12-26', '2026-09-27']);
  // a late report about an old contact is still a recent report
  assert.deepEqual(days(on('2026-12-26', '2026-03-01'), on('2026-12-20')), ['2026-12-20', '2026-12-26']);
});
