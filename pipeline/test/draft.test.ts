import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { DRAFT_MODEL, draft } from '../../workers/intake/draft.ts';
import { DRAFT_FIELDS, settle, tidy, wordCount, type DraftField, type ModelDraft } from '../../shared/draft.ts';
import { ROOT } from '../lib/io.ts';

const TODAY = '2026-12-24';
const LIST = new Map([['united', 'United Airlines United'], ['chase', 'JPMorgan Chase Chase']]);
const STORY = tidy("Um so yesterday I called united about a refund and uh I was on hold for forty five minutes and the bot kept sending me in circles. I did not get my money back but the lady was really nice.");
const answer = (field: DraftField, value: string, said: string, stated = true) => ({ field, value, said, stated });
const model = (over: Partial<ModelDraft> = {}): ModelDraft => ({ answers: [], not_listed: '', comment: [], ...over });
const values = (m: ModelDraft, story = STORY) => Object.fromEntries(settle(m, story, LIST, TODAY).answers.map((a) => [a.field, a.value]));

test('ums and tags go, the story stays', () => {
  assert.equal(tidy('Um, I called <b>uh Chase, hmm twice'), 'I called b Chase, twice');
  assert.equal(tidy('the umbrella and the hummus'), 'the umbrella and the hummus');
  assert.equal(wordCount("I didn't, get it."), 4);
});

test('an answer stands only on words that are in the story', () => {
  assert.deepEqual(values(model({ answers: [
    answer('company', 'united', 'I called United'),
    answer('request', 'refund', 'about a refund'),
    answer('minutes_to_human', '45', 'on hold for forty five minutes'),
    answer('reached_human', 'yes', 'the lady was really nice', false),
    answer('outcome', 'resolved', 'they fixed everything'),
  ] })), { company: 'united', request: 'refund', reached_human: true, minutes_to_human: 45 });
  // part of a word is not a word
  assert.deepEqual(values(model({ answers: [answer('request', 'refund', 'fund')] })), {});
  assert.deepEqual(values(model({ answers: [answer('request', 'refund', ' ... ')] })), {});
});

test('values outside the form are dropped', () => {
  const said = 'yesterday I called united';
  assert.deepEqual(values(model({ answers: [
    answer('company', 'made-up-air', said), answer('channel', 'fax', said), answer('rating_overall', '9', said),
    answer('contacts', 'two', said), answer('contacted_on', '2026-12-25', said), answer('ai_share', '-5', said),
  ] })), {});
  assert.deepEqual(values(model({ answers: [answer('contacted_on', '2025-01-01', said)] })), {});
  assert.deepEqual(values(model({ answers: [answer('contacted_on', '2026-12-23', said)] })), { contacted_on: '2026-12-23' });
});

test('answers about a person need a person', () => {
  const wait = answer('minutes_to_human', '45', 'forty five minutes');
  const stars = answer('rating_people', '5', 'the lady was really nice', false);
  assert.deepEqual(values(model({ answers: [wait, stars] })), {});
  assert.deepEqual(values(model({ answers: [wait, stars, answer('reached_human', 'no', 'the bot kept sending me in circles')] })), { reached_human: false });
});

test('what was worked out is marked, and the last answer wins', () => {
  const { answers } = settle(model({ answers: [
    answer('rating_speed', '2', 'on hold for forty five minutes', false), answer('rating_speed', '1', 'on hold for forty five minutes', false),
    answer('request', 'refund', 'about a refund'),
  ] }), STORY, LIST, TODAY);
  assert.deepEqual(answers.map((a) => [a.field, a.value, a.guess]), [['request', 'refund', false], ['rating_speed', 1, true]]);
});

test('the comment holds only passages of the story, in its order', () => {
  const comment = (...passages: string[]) => settle(model({ comment: passages }), STORY, LIST, TODAY).comment;
  assert.equal(comment('the bot kept sending me in circles', 'I was on hold for forty five minutes'), 'I was on hold for forty five minutes. The bot kept sending me in circles.');
  assert.equal(comment('The experience was suboptimal'), null);
  assert.equal(comment('get my money back'), null, 'a passage may not leave its "not" behind');
  assert.equal(comment('I did not get my money back', 'not get my money back'), 'I did not get my money back.', 'no passage twice');
  assert.equal(comment(), null);
});

test('a company we do not cover is named in the words of the story', () => {
  const story = 'I called frontier dental twice and nobody picked up the phone at all';
  assert.equal(settle(model({ not_listed: 'frontier dental' }), story, LIST, TODAY).notListed, 'frontier dental');
  assert.equal(settle(model({ not_listed: 'Acme' }), story, LIST, TODAY).notListed, null);
});

test('contact details never reach the model', () => {
  const story = tidy('My number is 415 555 0134 and my email is jo@example.com, booking ABC12X');
  assert.ok(!/0134|jo@|ABC12X/.test(story), story);
});

test('private numbers go, waits and dates stay', () => {
  const kept: [string, string][] = [
    ['called 1 800 221 1212 90 minutes later nothing', 'called [number] 90 minutes later nothing'],
    ['800 221 1212 45 minutes on hold', '[number] 45 minutes on hold'],
    ['on 12 20 2026 at 2 30', 'on 12 20 2026 at 2 30'],
    ['at 9 00 10 15 and 11 30', 'at 9 00 10 15 and 11 30'],
    ['they owe me $1,250.00 since 2 15', 'they owe me $1,250.00 since 2 15'],
    ['one eight hundred two two one one two one two', '[number]'],
    ['my social is five five five one two six seven eight nine', 'my social is [number]'],
    ['write john dot smith at gmail dot com', 'write [email]'],
    ['card 4111 1111 1111 1111 ends', 'card [number] ends'],
    ['my ER bill, er, twice', 'my ER bill, twice'],
    ['my Amex is 3782 822463 10005 ok', 'my Amex is [number] ok'],
    ['social 1 2 3 4 5 6 7 8 9 there', 'social [number] there'],
    ['account 123-456-789 or 1234 5678 90', 'account [number] or [number]'],
    ['account 1234 5678 90 minutes later', 'account [number] 90 minutes later'],
    ['ring 020 7946 0958', 'ring [number]'],
    ['jsmith at gmail.com', '[email]'],
    ['I looked at delta.com 3 or 4 times', 'I looked at delta.com 3 or 4 times'],
  ];
  for (const [said, left] of kept) assert.equal(tidy(said), left);
});

test('numbers and days in the quote have to match the answer', () => {
  const check = (field: DraftField, value: string, said: string) => field in values(model({ answers: [answer('reached_human', 'yes', 'a lady'), answer(field, value, said)] }), `a lady ${said} there`);
  const yes: [DraftField, string, string][] = [
    ['minutes_to_human', '45', 'forty five minutes'], ['minutes_to_human', '45', 'three quarters of an hour'], ['minutes_to_human', '90', 'an hour and a half'],
    ['minutes_to_human', '120', 'like two hours'], ['minutes_to_human', '45', 'twenty with the bot and then twenty five on hold'], ['minutes_to_human', '105', '1 hour 45 minutes'],
    ['contacts', '3', 'called three times'], ['contacts', '2', 'called twice'], ['cost_usd', '150', 'a hundred and fifty bucks'], ['cost_usd', '1250', '$1,250'],
    ['contacted_hour', '14', 'around two in the afternoon'], ['contacted_hour', '14', 'at 2:30 pm'], ['contacted_hour', '12', 'at noon'],
    ['contacted_on', '2026-12-03', 'on December 3rd'], ['contacted_on', '2026-12-03', 'the 3rd of December'], ['contacted_hour', '9', 'at 9 in the morning'],
    ['contacted_on', '2026-12-23', 'yesterday'], ['contacted_on', '2026-12-22', 'last Tuesday'], ['contacted_on', '2026-12-20', 'on 12 20 2026'],
  ];
  const no: [DraftField, string, string][] = [
    ['minutes_to_human', '450', 'forty five minutes'], ['minutes_to_human', '45', 'forever'], ['contacts', '4', 'called three times'], ['cost_usd', '15', 'fifty bucks'],
    ['contacted_on', '2026-12-13', 'on December 3rd'], ['contacted_hour', '2', 'at 2 in the afternoon'], ['contacted_hour', '21', 'at 9 in the morning'],
    ['contacted_hour', '9', 'around two in the afternoon'], ['contacted_on', '2026-12-22', 'yesterday'], ['contacted_on', '2026-12-21', 'last Tuesday'],
  ];
  for (const row of yes) assert.ok(check(...row), row.join(' / '));
  for (const row of no) assert.ok(!check(...row), row.join(' / '));
});

test('a quote may not hide a "never", or an answer that was taken back', () => {
  assert.deepEqual(values(model({ answers: [answer('outcome', 'resolved', 'got a refund')] }), 'I never got a refund'), {});
  const story = 'it was Monday no wait it was Tuesday when I called';
  assert.deepEqual(values(model({ answers: [answer('contacted_on', '2026-12-21', 'it was Monday')] }), story), {});
  assert.deepEqual(values(model({ answers: [answer('contacted_on', '2026-12-22', 'it was Tuesday')] }), story), { contacted_on: '2026-12-22' });
});

test('an hour with a time zone, a guessed direct answer and a share nobody can have are left out', () => {
  const story = 'I called at nine Eastern and a person finally picked up';
  assert.deepEqual(values(model({ answers: [
    answer('contacted_hour', '9', 'at nine Eastern'), answer('reached_human', 'yes', 'a person finally picked up'),
    { ...answer('reached_by', 'answered', 'a person finally picked up'), stated: false },
  ] }), story), { reached_human: true });
  assert.deepEqual(values(model({ answers: [answer('reached_human', 'no', 'nobody ever wrote back'), answer('ai_share', '0', 'nobody ever wrote back')] }), 'I emailed them and nobody ever wrote back'), { reached_human: false });
});

test('a "cannot" or "didnt" before the quote counts too', () => {
  for (const story of ['they cannot give me my money back at all', 'they didnt give me my money back at all', 'they did not really give me my money back at all']) {
    const result = settle(model({ answers: [answer('outcome', 'resolved', 'give me my money back')], comment: ['give me my money back at all'] }), story, LIST, TODAY);
    assert.deepEqual([result.answers, result.comment], [[], null], story);
  }
});

test('stars and the bot share are a guess unless the number was said', () => {
  const story = 'I called united and the lady was lovely, I give her four stars but one star overall and it was half bot';
  const { answers } = settle(model({ answers: [
    answer('reached_human', 'yes', 'the lady was lovely'), answer('rating_speed', '1', 'the lady was lovely'),
    answer('rating_people', '4', 'I give her four stars'), answer('rating_overall', '1', 'one star overall'),
    answer('ai_share', '50', 'it was half bot'),
  ] }), story, LIST, TODAY);
  assert.deepEqual(answers.filter((a) => a.guess).map((a) => a.field), ['rating_speed']);
  const [share] = settle(model({ answers: [answer('ai_share', '100', 'I called united')] }), story, LIST, TODAY).answers;
  assert.equal(share.guess, true);
});

test('names with capitals inside are pointed out, shouting is not', () => {
  const names = (story: string) => settle(model({ comment: [story] }), story, LIST, TODAY).names;
  assert.deepEqual(names("I got LaToya and then O'Brien and McKenzie and KAREN on the USA line"), ['LaToya', "O'Brien", 'McKenzie', 'KAREN']);
  assert.deepEqual(names('THIS WAS THE WORST CALL EVER and NOBODY HELPED'), []);
});

test('possible names in the comment are pointed out', () => {
  const story = 'I called United about my flight to Denver. This guy Kevin hung up on me. Maria lopez in billing fixed it on Tuesday.';
  const { comment, names } = settle(model({ comment: ['This guy Kevin hung up on me', 'Maria lopez in billing fixed it on Tuesday'] }), story, LIST, TODAY);
  assert.equal(comment, 'This guy Kevin hung up on me. Maria lopez in billing fixed it on Tuesday.');
  assert.deepEqual(names, ['Kevin', 'Maria']);
});

test('a masked swear word stays masked', () => {
  const story = 'what a load of b******* that was';
  assert.equal(settle(model({ comment: [story] }), story, LIST, TODAY).comment, 'What a load of b******* that was.');
});

test('the skills explain every answer the model may give', () => {
  const dir = join(ROOT, 'workers/intake/skills');
  const text = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
  for (const field of [...DRAFT_FIELDS, 'comment', 'not_listed']) assert.ok(text.includes(`\`${field}\``), field);
});

test('one call to the model, and its reply goes through the check', async () => {
  let sent: any;
  const reply = model({
    answers: [answer('company', 'united', 'I called united'), answer('channel', 'chat', 'I used the chat')],
    comment: ['I was on hold for forty five minutes'],
  });
  const client = new Anthropic({
    apiKey: 'test', maxRetries: 0,
    fetch: async (_url, init) => {
      sent = JSON.parse(String(init!.body));
      return Response.json({
        id: 'msg_1', type: 'message', role: 'assistant', model: DRAFT_MODEL, stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: JSON.stringify(reply) }], usage: { input_tokens: 1, output_tokens: 1 },
      });
    },
  });
  const made = await draft(client, ['# One', '# Two'], [{ slug: 'united', name: 'United Airlines', shortName: 'United' }], `Um ${STORY} <b>`, TODAY);
  assert.deepEqual(made.answers.map((a) => a.field), ['company']);
  assert.equal(made.comment, 'I was on hold for forty five minutes.');
  assert.match(sent.system[0].text, /^# One\n\n# Two\n\n# Companies\n\nunited: United Airlines$/);
  assert.match(sent.messages[0].content, /^Today is Thursday 2026-12-24\.\n\n<story>\nso yesterday/);
  assert.equal(sent.output_config.format.type, 'json_schema');
});
