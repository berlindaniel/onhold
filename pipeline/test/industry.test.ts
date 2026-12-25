import assert from 'node:assert/strict';
import { test } from 'node:test';
import { full, line, under } from '../../src/lib/bands.ts';
import { companies } from '../../src/lib/data.ts';
import { industryTrends, mean } from '../../src/lib/industry.ts';
import { trend } from '../../src/lib/trend.ts';

const all = companies();
const { days, lines } = industryTrends(all)!;

test('every industry has a line, with one value per day', () => {
  assert.deepEqual(lines.map((l) => l.id).sort(), ['all', ...new Set(all.map((c) => c.facts.industry))].sort());
  for (const l of lines) {
    assert.equal(l.ai.length, days.length);
    assert.equal(l.quality.length, days.length);
    for (const v of l.ai) assert.ok(v === null || (v >= 0 && v <= 100));
    for (const v of l.quality) assert.ok(v === null || (v >= 1 && v <= 5));
  }
});

test('a day is the plain average of its companies', () => {
  const travel = all.filter((c) => c.facts.industry === 'travel').map((c) => trend(c)!.days.find((d) => d.day === days.at(-1))?.values.agent ?? null).filter((v) => v !== null);
  const human = travel.reduce((a, b) => a + b, 0) / travel.length;
  assert.ok(Math.abs(lines.find((l) => l.id === 'travel')!.ai.at(-1)! - (100 - human)) < 0.06);
});

test('sample and real figures never mix', () => {
  const anyReal = all.some((c) => c.stats && !c.stats.sample);
  if (!anyReal) assert.ok(lines.every((l) => l.sample));
  // two companies with real figures are too few: the industry keeps its sample
  const few = all.filter((c) => c.facts.industry === 'airline');
  assert.equal(industryTrends(few)!.lines.find((l) => l.id === 'airline')!.sample, few.filter((c) => c.stats && !c.stats.sample).length < 3);
});

test('gaps stay gaps in the drawing', () => {
  const values = [null, 20, 40, null, 60];
  assert.equal(line(values), 'M1 80.0L2 60.0M4 40.0h0');
  assert.equal(under(values), 'M1 100L1 80.0L2 60.0L2 100ZM4 100L4 40.0L4 100Z');
  assert.equal(full(values), 'M1 0H2V100H1ZM4 0H4V100H4Z');
  assert.equal(mean(values, 2), 50);
  assert.equal(mean([null, null], 1), null);
});
