/** The Overall Score: its weights, its limits, and that the parts on screen add up to the number above them. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { companies } from '../../src/lib/data.ts';
import { MEASURES, anyRealScore, measures, overallParts } from '../../src/lib/measures.ts';
import { OVERALL_PARTS, overallPoints, sum, type OverallInput } from '../../src/lib/overall.ts';
import { SERIES, latest, trend } from '../../src/lib/trend.ts';

const BEST: OverallInput = { quality: 5, resolved: 100, availability: 100, speed: 0, human: 100, automationFirst: 0 };
const WORST: OverallInput = { quality: 1, resolved: 0, availability: 0, speed: 30, human: 0, automationFirst: 100 };
const total = (input: OverallInput) => sum(overallPoints(input)!);

test('outcomes weigh most, availability and speed the same, and the rest least', () => {
  const max = Object.fromEntries(OVERALL_PARTS.map((part) => [part.id, part.max]));
  assert.equal(sum(OVERALL_PARTS.map((part) => part.max)), 100);
  assert.ok(max.outcomes > max.availability);
  assert.equal(max.availability, max.speed);
  assert.ok(max.human + max.first < max.speed);
});

test('the scale runs from 0 to 100 and never past its ends', () => {
  assert.equal(total(BEST), 100);
  assert.equal(total(WORST), 0);
  assert.equal(total({ ...WORST, speed: 240 }), 0);
  assert.equal(total({ quality: 3, resolved: 50, availability: 50, speed: 15, human: 50, automationFirst: 50 }), 50);
});

test('a missing figure gives no score, and an unconfirmed first answer earns nothing', () => {
  for (const id of ['quality', 'resolved', 'availability', 'speed', 'human'] as const) assert.equal(overallPoints({ ...BEST, [id]: null }), null, id);
  assert.equal(total({ ...BEST, automationFirst: null }), 95);
});

test('every company shows one Overall Score: the same on its graph, in its measures and as the sum of its parts', () => {
  const series = SERIES.find((s) => s.id === 'overall')!;
  for (const c of companies()) {
    const name = c.facts.slug;
    const parts = overallParts(c);
    const shown = measures(c).overall;
    assert.equal(shown.value, parts && String(Math.round(sum(parts))), name);
    const graph = trend(c) && latest(trend(c)!.days, series);
    if (graph) assert.ok(Math.abs(graph.value - sum(parts!)) < 1e-9, name);
    parts?.forEach((points, i) => assert.ok(points >= 0 && points <= OVERALL_PARTS[i].max, `${name} ${OVERALL_PARTS[i].id}`));
    // made-up reports are behind it, so it says so
    assert.equal(shown.sample, Boolean(c.stats?.sample), name);
  }
  assert.equal(MEASURES[0].id, 'overall');
});

test('the first real Overall Score brings back every column of the index, and a sample never does', () => {
  // what data.ts makes of a company once a daily snapshot has figures from real reports
  const [some, ...rest] = companies().filter((c) => c.stats?.sample && c.snapshots.length);
  if (!some) return;  // every company has real reports by now
  assert.equal(anyRealScore([some, ...rest]), false);
  const day = { ...some.snapshots.at(-1)!, reports: 12, waitMinutes: 9, quality: 3.4, agentShare: 55, agentRate: 70, resolvedRate: 60 };
  assert.equal(anyRealScore([{ ...some, reports: [], stats: null, snapshots: [...some.snapshots.slice(0, -1), day] }, ...rest]), true);
});
