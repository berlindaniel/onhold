import assert from 'node:assert/strict';
import { test } from 'node:test';
import { companies } from '../../src/lib/data.ts';
import { journeys, personRoutes, stops } from '../../src/lib/guide.ts';
import type { CompanyFile } from '../schema.ts';

const all = companies().map((c) => c.facts);
const base = all.find((f) => f.slug === 'delta')!;
type Path = CompanyFile['tasks'][number]['paths'][number];
const path = (over: Partial<Path>): Path => ({
  on: 'web', about: null, url: null, ends: null, complete: true, sources: ['s1'],
  steps: [{ do: 'tap', label: 'My Trips', what: null, where: 'Top right corner' }, { do: 'choose', label: null, what: 'The flight you want to change', where: null }], ...over,
});
const withPaths = (paths: Path[]): CompanyFile => ({ ...base, tasks: [{ ...base.tasks.find((t) => t.label === 'Change a flight')!, paths }] });
const doing = (f: CompanyFile) => journeys(f).at(-1)!.steps.find((s) => s.stage === 'do')!;

test('published steps become one picture each, from opening the site to the end', () => {
  const [way] = doing(withPaths([path({})])).ways;
  assert.deepEqual(way.frames.map((f) => f.text), ['Open', 'Tap “My Trips”', 'Choose the flight you want to change', 'Save the message you get at the end']);
  assert.equal(way.frames[1].button, 'My Trips');
  assert.equal(way.frames[1].where, 'Top right corner');
});

test('steps that stop early end in a gap, and No then leads to a person', () => {
  const f = withPaths([path({ complete: false })]);
  assert.ok(stops(doing(f).ways[0]));
  assert.equal(doing(f).ask, 'worked');
  const steps = journeys(f).at(-1)!.steps;
  assert.equal(steps[steps.indexOf(steps.find((s) => s.stage === 'do')!) + 1].stage, 'more');
});

test('a way that leads to the end comes before one that stops', () => {
  const ways = doing(withPaths([path({ complete: false }), path({ on: 'app' })])).ways;
  assert.deepEqual(ways.map((w) => [w.name, stops(w)]), [['App', false], ['Website', true]]);
});

test('a special case does not push out the general start point, and two cases do', () => {
  const task = base.tasks.find((t) => t.label === 'Change a flight')!;
  assert.ok(task.specs.some((row) => row.label === 'Start point'));
  assert.equal(doing(withPaths([path({ about: 'Basic tickets' })])).ways.length, 2);
  assert.equal(doing(withPaths([path({ about: 'Basic tickets' }), path({ about: 'Award tickets' })])).ways.length, 2);
  assert.equal(doing(withPaths([path({})])).ways.length, 1);
});

test('a complaint to a government office comes last and replaces nothing', () => {
  const f: CompanyFile = { ...withPaths([path({ sources: ['gov'] })]), sources: { ...base.sources, gov: { ...base.sources.s1, url: 'https://www.transportation.gov/airconsumer', kind: 'regulator' } } };
  assert.deepEqual(doing(f).ways.map((w) => w.name), ['Website', 'Government office']);
});

test('a call that comes first, such as 911, comes before opening the site', () => {
  const [way] = doing(withPaths([path({ steps: [{ do: 'call', label: '911', what: null, where: null }, { do: 'tap', label: 'Report', what: null, where: null }] })])).ways;
  assert.deepEqual(way.frames.slice(0, 3).map((f) => [f.text, f.opens]), [['Call', undefined], ['Open', true], ['Tap “Report”', undefined]]);
});

test('an icon is described, a button is named', () => {
  const [way] = doing(withPaths([path({ steps: [{ do: 'tap', label: 'profile icon', what: null, where: null }, { do: 'tap', label: 'Help', what: null, where: null }] })])).ways;
  assert.deepEqual(way.frames.slice(1, 3).map((f) => [f.text, f.button]), [['Tap the profile icon', undefined], ['Tap “Help”', 'Help']]);
});

test('no guide tells anyone to follow the steps without naming them', () => {
  for (const f of all) for (const j of journeys(f)) for (const s of j.steps) for (const w of s.ways) {
    for (const frame of w.frames) assert.doesNotMatch(frame.text, /follow the steps/i, `${f.slug}: ${j.title}`);
    assert.equal(w.frames.filter((frame) => frame.gap).length <= 1 && (!stops(w) || Boolean(w.frames.at(-1)!.gap)), true, `${f.slug}: ${j.title}: nothing comes after a gap`);
  }
});

test('a channel for one product is never the way to a person', () => {
  for (const f of all) for (const channel of f.channels.filter((c) => c.about)) assert.ok(!personRoutes(f).some((route) => route.title === channel.label), `${f.slug}: ${channel.label}`);
});
