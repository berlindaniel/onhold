import assert from 'node:assert/strict';
import { test } from 'node:test';
import { full, line, under } from '../../src/lib/bands.ts';
import { companies, type Company } from '../../src/lib/data.ts';
import { firstAnswers, industryTrends, mean, openRange } from '../../src/lib/industry.ts';

const all = companies();
/** A company as it looks once its daily snapshots hold real figures: `days` of them, ending on its last day. */
function reported(c: Company, days: number, agentShare: number, quality: number): Company {
  const last = Date.parse('2027-01-31');
  const snapshots = Array.from({ length: days }, (_, i) => ({
    day: new Date(last - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10), scoringVersion: 2, availability: 70, automationFirst: 100, staffedHours: 168,
    reports: 12, waitMinutes: 9, quality, agentShare, agentRate: 80, resolvedRate: 60,
  }));
  return { ...c, reports: [], stats: null, sampleHistory: [], snapshots };
}
const airlines = all.filter((c) => c.facts.industry === 'airline');

test('made-up reports never draw an industry', () => {
  const sampled = all.filter((c) => c.stats?.sample);
  assert.equal(industryTrends(sampled), null);
  // nor do they join the real ones
  const mixed = [...airlines.slice(0, 3).map((c) => reported(c, 5, 40, 4)), ...airlines.slice(3).filter((c) => c.stats?.sample)];
  const line = industryTrends(mixed)!.lines.find((l) => l.id === 'airline')!;
  assert.equal(line.ai.at(-1), 60);
  assert.equal(line.quality.at(-1), 4);
});

test('an industry starts with its third company, and gains a day with every snapshot', () => {
  const real = (n: number, days: number) => airlines.slice(0, n).map((c, i) => reported(c, days, 20 + 30 * i, 3 + i / 2));
  assert.equal(industryTrends(real(2, 5)), null);
  for (const days of [5, 6, 40]) {
    const { lines, days: axis } = industryTrends(real(3, days))!;
    assert.deepEqual(lines.map((l) => l.id), ['all', 'airline']);
    assert.equal(lines[1].ai.length, axis.length);
    assert.equal(lines[1].ai.filter((v) => v !== null).length, days);
    // the plain average of the three: 100 - (20 + 50 + 80) / 3
    assert.equal(lines[1].ai.at(-1), 50);
    assert.equal(lines[1].quality.at(-1), 3.5);
    assert.equal(openRange(lines).id, days > 31 ? '6m' : days > 8 ? '1mo' : '1w');
  }
});

test('who answers first adds up to 100 percent in every industry', () => {
  const rows = firstAnswers(all);
  assert.equal(rows[0].id, 'all');
  for (const r of rows) assert.ok(Math.abs(r.ai + r.menu + r.person + r.unknown - 100) < 1e-9, r.id);
});

test('gaps stay gaps in the drawing', () => {
  const values = [null, 20, 40, null, 60];
  assert.equal(line(values), 'M1 80.0L2 60.0M4 40.0h0');
  assert.equal(under(values), 'M1 100L1 80.0L2 60.0L2 100ZM4 100L4 40.0L4 100Z');
  assert.equal(full(values), 'M1 0H2V100H1ZM4 0H4V100H4Z');
  assert.equal(mean(values, 2), 50);
  assert.equal(mean([null, null], 1), null);
});
