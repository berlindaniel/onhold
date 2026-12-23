/**
 * Synthetic sample reports -> data/reports-sample/<slug>.json
 *
 *   node pipeline/make-sample-reports.ts            write for every company
 *   node pipeline/make-sample-reports.ts --dry-run  print the summary only
 *   node pipeline/make-sample-reports.ts --clear    delete all sample files (run this once real reports exist)
 *
 * These are NOT consumer reports. They exist so the reports interface has something to show
 * before real submissions arrive. To keep them fair:
 *   - every company draws from the SAME distribution below; nothing about the company feeds in
 *   - every company gets the same mix of outcomes (58% resolved, 22% partly, 20% not), so the
 *     headline figure is near-identical everywhere and cannot be read as a ranking
 *   - the only per-company input is a random seed derived from its slug, which varies the details
 *   - so any difference between two companies' sample figures is noise, by construction
 *   - every record carries sample: true, and the site labels every figure built from them
 */
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CompanyFile, ReportsFile, type Report } from './schema.ts';
import { DATA, companySlugs, parseArgs, paths, readJson, writeJson } from './lib/io.ts';

const { flags } = parseArgs();

if (flags.has('clear')) {
  const dir = join(DATA, 'reports-sample');
  if (existsSync(dir)) rmSync(dir, { recursive: true });
  console.log('Removed data/reports-sample/. The site now shows real reports only.');
  process.exit(0);
}

/** Fixed anchor so regenerating does not churn the files. */
const ANCHOR = Date.UTC(2026, 11, 20);

function seedFrom(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Weighted<T> = readonly (readonly [T, number])[];
function pick<T>(rand: () => number, options: Weighted<T>): T {
  const total = options.reduce((sum, [, w]) => sum + w, 0);
  let roll = rand() * total;
  for (const [value, weight] of options) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return options[options.length - 1][0];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/* ---- the one shared distribution ---- */
const REQUEST: Weighted<Report['request']> = [['refund', 28], ['change', 18], ['cancel', 16], ['billing', 14], ['dispute', 10], ['technical', 10], ['other', 4]];
const CHANNEL: Weighted<Report['channel']> = [['phone', 45], ['chat', 35], ['app', 10], ['sms', 4], ['social', 3], ['email', 3]];
/** Outcomes are dealt in fixed proportions, not drawn, so no company looks better or worse. */
const OUTCOME_SHARE = { resolved: 0.58, partial: 0.22 } as const;
function dealOutcomes(rand: () => number, count: number): Report['outcome'][] {
  const resolved = Math.round(count * OUTCOME_SHARE.resolved);
  const partial = Math.round(count * OUTCOME_SHARE.partial);
  const deck: Report['outcome'][] = Array.from({ length: count }, (_, i) =>
    i < resolved ? 'resolved' : i < resolved + partial ? 'partial' : 'unresolved');
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
const CONTACTS: Weighted<number> = [[1, 55], [2, 28], [3, 12], [4, 5]];
const AI_MEAN: Record<Report['channel'], number> = { phone: 35, chat: 58, app: 62, sms: 50, social: 20, email: 25, in_person: 5 };

const NOUN: Record<Report['request'], string> = {
  refund: 'refund', change: 'change', cancel: 'cancellation', billing: 'billing question',
  dispute: 'dispute', technical: 'technical problem', other: 'request',
};

const TEXT = {
  resolvedHuman: [
    'Reached a person after about {m} minutes and the {r} was sorted in one conversation.',
    'The automated part took my details, then an agent picked up and finished the {r}.',
    'Asked for an agent early, waited {m} minutes, and the {r} went through.',
    'Agent was clear about the steps. The {r} was confirmed by email the same day.',
  ],
  resolvedAuto: [
    'The assistant handled the {r} from start to finish. Did not need an agent.',
    'Did the whole {r} through the automated flow in a few minutes.',
  ],
  partial: [
    'Got part of what I asked for. It took {c} contacts and the rest is still open.',
    'The {r} was accepted but I was told to wait for a follow-up that has not come yet.',
    'Agent could do some of the {r} and passed the rest to another team.',
  ],
  unresolvedHuman: [
    'Spoke to a person after {m} minutes but they could not complete the {r}.',
    'Was transferred twice and the {r} is still not done after {c} contacts.',
  ],
  unresolvedAuto: [
    'Could not get past the automated assistant to anyone who could help with the {r}.',
    'The assistant kept offering help articles. Gave up on the {r} for now.',
  ],
} as const;

function makeReports(slug: string, hasPhone: boolean): Report[] {
  const rand = mulberry32(seedFrom(`onhold-sample:${slug}`));
  const count = 18 + Math.floor(rand() * 15);
  const outcomes = dealOutcomes(rand, count);
  const reports: Report[] = [];
  for (let i = 0; i < count; i++) {
    const request = pick(rand, REQUEST);
    let channel = pick(rand, CHANNEL);
    if (channel === 'phone' && !hasPhone) channel = 'chat';
    const outcome = outcomes[i];
    const aiShare = Math.round(clamp(AI_MEAN[channel] + (rand() + rand() + rand() - 1.5) * 60, 0, 100) / 5) * 5;
    const reachedHuman = aiShare < 95 && rand() < 0.82;
    // log-normal-ish wait, median near 11 minutes
    const minutesToHuman = reachedHuman ? Math.round(clamp(Math.exp(2.4 + (rand() + rand() - 1) * 1.6), 1, 75)) : null;
    const contacts = outcome === 'resolved' ? pick(rand, CONTACTS) : clamp(pick(rand, CONTACTS) + 1, 1, 5);
    const easeBase = { resolved: 4.1, partial: 2.9, unresolved: 1.7 }[outcome];
    const ease = Math.round(clamp(easeBase + (rand() - 0.5) * 1.8 - (contacts - 1) * 0.3, 1, 5));
    const bucket =
      outcome === 'resolved' ? (reachedHuman ? TEXT.resolvedHuman : TEXT.resolvedAuto)
      : outcome === 'partial' ? TEXT.partial
      : reachedHuman ? TEXT.unresolvedHuman : TEXT.unresolvedAuto;
    const text = rand() < 0.62
      ? bucket[Math.floor(rand() * bucket.length)]
          .replace('{m}', String(minutesToHuman ?? 10))
          .replace('{c}', String(Math.max(2, contacts)))
          .replace('{r}', NOUN[request])
      : null;
    const date = new Date(ANCHOR - Math.floor(rand() * 90) * 86_400_000).toISOString().slice(0, 10);
    reports.push({
      id: `sample-${slug}-${String(i + 1).padStart(2, '0')}`,
      sample: true,
      date, request, channel, aiShare, reachedHuman, minutesToHuman, outcome, contacts, ease, text,
      origin: null,
    });
  }
  return reports.sort((a, b) => b.date.localeCompare(a.date));
}

for (const slug of companySlugs()) {
  const company = CompanyFile.parse(readJson(paths.company(slug)));
  const reports = makeReports(slug, company.phones.length > 0);
  const resolved = reports.filter((r) => r.outcome === 'resolved').length;
  console.log(`${slug.padEnd(16)} ${reports.length} sample reports, ${Math.round((resolved / reports.length) * 100)}% resolved (same mix for every company)`);
  if (!flags.has('dry-run')) writeJson(paths.sampleReports(slug), ReportsFile.parse({ slug, reports }));
}
