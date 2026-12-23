/**
 * Synthetic sample reports -> data/reports-sample/<slug>.json
 * Older ones for the trend graphs only -> data/reports-sample/history/<slug>.json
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
 *   - every rating dimension is dealt the same way: a fixed share of 5s, 4s, 3s, 2s and 1s, handed out
 *     by rank within the company's own sample, so the averages match everywhere
 *   - the way through to a person is dealt in fixed shares too, so no company's sample suggests a trick
 *     that works there
 *   - the only per-company input is a random seed derived from its slug, which varies the details
 *   - so any difference between two companies' sample figures is noise, by construction
 *   - every record carries sample: true, and the site labels every figure built from them
 */
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { CompanyFile, ReportsFile, type RatingDimension, type ReachedBy, type Report } from './schema.ts';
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
/** Days before the anchor. The reports count in every sample figure; the history only draws the trend graphs. */
const RECENT = { from: 0, days: 120 };
/** One year of graph, plus the 30 days its first point looks back on. */
const HISTORY = { from: 120, days: 275 };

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

/**
 * How sample reporters "got through", dealt in fixed shares among the reports that reached a person
 * after some automation. A contact with no automation at all was simply answered by a person.
 * Uses its own random stream, so adding it changed nothing else in the files.
 */
const WAY_SHARE: readonly (readonly [ReachedBy, number])[] = [['asked', 0.38], ['key', 0.24], ['handed', 0.22], ['callback', 0.1], ['other', 0.06]];
function dealWays(slug: string, drafts: { reachedHuman: boolean; aiShare: number; channel: Report['channel'] }[]): (ReachedBy | null)[] {
  const rand = mulberry32(seedFrom(`onhold-sample-way:${slug}`));
  const out: (ReachedBy | null)[] = drafts.map((d) => (!d.reachedHuman ? null : d.aiShare <= 5 ? 'answered' : null));
  const open = drafts.map((d, index) => ({ d, index })).filter(({ d }) => d.reachedHuman && d.aiShare > 5);
  for (let i = open.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [open[i], open[j]] = [open[j], open[i]];
  }
  let cumulative = 0;
  let from = 0;
  WAY_SHARE.forEach(([way, part], i) => {
    cumulative += part;
    const to = i === WAY_SHARE.length - 1 ? open.length : Math.round(cumulative * open.length);
    // Pressing a key only happens on the phone; elsewhere the same report asked for a person.
    for (let k = from; k < to; k++) out[open[k].index] = way === 'key' && open[k].d.channel !== 'phone' ? 'asked' : way;
    from = Math.max(from, to);
  });
  return out;
}

/** Share of 5s, 4s, 3s, 2s and 1s for each rating dimension. The same for every company. */
const RATING_SHARE: Record<RatingDimension, readonly number[]> = {
  overall: [0.22, 0.3, 0.22, 0.14, 0.12],
  access: [0.24, 0.28, 0.22, 0.16, 0.1],
  speed: [0.16, 0.26, 0.26, 0.2, 0.12],
  resolution: [0.34, 0.24, 0.16, 0.12, 0.14],
  people: [0.34, 0.32, 0.18, 0.1, 0.06],
  automation: [0.12, 0.22, 0.28, 0.22, 0.16],
};

/**
 * Hand out ratings by rank. `latent` holds a made-up satisfaction value per report (null = not asked).
 * The highest values get the 5s, and so on down, in the fixed shares above.
 */
function dealRatings(latent: (number | null)[], share: readonly number[]): (number | null)[] {
  const asked = latent.map((value, index) => ({ value, index })).filter((x): x is { value: number; index: number } => x.value !== null);
  asked.sort((a, b) => b.value - a.value || a.index - b.index);
  const out: (number | null)[] = latent.map(() => null);
  let cumulative = 0;
  let from = 0;
  share.forEach((part, i) => {
    cumulative += part;
    const to = i === share.length - 1 ? asked.length : Math.round(cumulative * asked.length);
    for (let k = from; k < to; k++) out[asked[k].index] = 5 - i;
    from = Math.max(from, to);
  });
  return out;
}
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
    'Had to repeat my details once after the handover, but the agent fixed the {r} quickly.',
    'About {m} minutes on hold, then a short call. The {r} showed up on my account that evening.',
  ],
  resolvedAuto: [
    'The assistant handled the {r} from start to finish. Did not need an agent.',
    'Did the whole {r} through the automated flow in a few minutes.',
    'Followed the prompts and the {r} was done before I thought to ask for a person.',
  ],
  partial: [
    'Got part of what I asked for. It took {c} contacts and the rest is still open.',
    'The {r} was accepted but I was told to wait for a follow-up that has not come yet.',
    'Agent could do some of the {r} and passed the rest to another team.',
    'Half of the {r} went through. I was given a reference number for the rest.',
  ],
  unresolvedHuman: [
    'Spoke to a person after {m} minutes but they could not complete the {r}.',
    'Was transferred twice and the {r} is still not done after {c} contacts.',
    'The agent was polite but said the {r} had to go to a different department, which never called back.',
  ],
  unresolvedAuto: [
    'Could not get past the automated assistant to anyone who could help with the {r}.',
    'The assistant kept offering help articles. Gave up on the {r} for now.',
    'Asked for an agent several times and was sent back to the start of the menu each time.',
  ],
} as const;

function makeReports(slug: string, hasPhone: boolean, span = RECENT): Report[] {
  const older = span === HISTORY;
  const rand = mulberry32(seedFrom(`onhold-sample${older ? '-history' : ''}:${slug}`));
  const noise = (spread: number) => (rand() + rand() - 1) * spread;
  // as many reports a day in the history as in the recent ones
  const count = Math.round((24 + Math.floor(rand() * 15)) * (span.days / RECENT.days));
  const outcomes = dealOutcomes(rand, count);
  const drafts: Omit<Report, 'ratings' | 'reachedBy'>[] = [];
  const used = new Map<string, number>();
  const latent: Record<RatingDimension, (number | null)[]> = { overall: [], access: [], speed: [], resolution: [], people: [], automation: [] };

  for (let i = 0; i < count; i++) {
    const request = pick(rand, REQUEST);
    let channel = pick(rand, CHANNEL);
    if (channel === 'phone' && !hasPhone) channel = 'chat';
    const outcome = outcomes[i];
    const aiShare = Math.round(clamp(AI_MEAN[channel] + (rand() + rand() + rand() - 1.5) * 60, 0, 100) / 5) * 5;
    // A contact handled mostly by people reached one by definition; a fully automated one did not.
    const reachedHuman = aiShare <= 15 ? true : aiShare < 95 && rand() < 0.8;
    // log-normal-ish wait, median near 11 minutes
    const minutesToHuman = reachedHuman ? Math.round(clamp(Math.exp(2.4 + (rand() + rand() - 1) * 1.6), 1, 75)) : null;
    const contacts = outcome === 'resolved' ? pick(rand, CONTACTS) : clamp(pick(rand, CONTACTS) + 1, 1, 5);
    const bucket =
      outcome === 'resolved' ? (reachedHuman ? TEXT.resolvedHuman : TEXT.resolvedAuto)
      : outcome === 'partial' ? TEXT.partial
      : reachedHuman ? TEXT.unresolvedHuman : TEXT.unresolvedAuto;
    // Take the least-used wording in the bucket, so the same sentence does not repeat back to back.
    const fewest = Math.min(...bucket.map((line) => used.get(line) ?? 0));
    const fresh = bucket.filter((line) => (used.get(line) ?? 0) === fewest);
    const wording = fresh[Math.floor(rand() * fresh.length)];
    const text = rand() < 0.86
      ? (used.set(wording, fewest + 1), wording)
          .replace('{m}', String(minutesToHuman ?? 10))
          .replace('{c}', String(Math.max(2, contacts)))
          .replace('{r}', NOUN[request])
      : null;
    const date = new Date(ANCHOR - (span.from + Math.floor(rand() * span.days)) * 86_400_000).toISOString().slice(0, 10);

    // Made-up satisfaction values. They only decide the order in which the fixed shares are dealt.
    const resolution = { resolved: 4.4, partial: 2.9, unresolved: 1.5 }[outcome] + noise(0.9);
    const speed = (reachedHuman ? 4.6 - minutesToHuman! / 14 : outcome === 'resolved' ? 4.4 : 2) - (contacts - 1) * 0.6 + noise(0.8);
    const access = (reachedHuman ? 4.4 - minutesToHuman! / 18 : outcome === 'resolved' ? 4 : 1.6) - (aiShare / 100) * 0.6 + noise(0.8);
    const people = reachedHuman ? { resolved: 4.4, partial: 3.6, unresolved: 2.6 }[outcome] + noise(1) : null;
    const automation = aiShare > 0
      ? 3 + (outcome === 'resolved' && !reachedHuman ? 1.3 : 0) - (outcome !== 'resolved' && !reachedHuman ? 1.3 : 0) - (aiShare > 70 && reachedHuman ? 0.4 : 0) + noise(1.1)
      : null;
    const side = [people, automation].filter((v): v is number => v !== null);
    const overall = 0.45 * resolution + 0.2 * access + 0.2 * speed + 0.15 * (side.length ? side.reduce((a, b) => a + b, 0) / side.length : resolution) + noise(0.5);
    latent.overall.push(overall);
    latent.access.push(access);
    latent.speed.push(speed);
    latent.resolution.push(resolution);
    latent.people.push(people);
    latent.automation.push(automation);

    drafts.push({
      id: `sample-${slug}-${older ? 'h' : ''}${String(i + 1).padStart(2, '0')}`,
      sample: true,
      date, request, channel, aiShare, reachedHuman, minutesToHuman, outcome, contacts, text: older ? null : text,
      origin: null,
    });
  }

  const dealt = Object.fromEntries(
    (Object.keys(latent) as RatingDimension[]).map((dimension) => [dimension, dealRatings(latent[dimension], RATING_SHARE[dimension])]),
  ) as Record<RatingDimension, (number | null)[]>;

  const ways = dealWays(slug, drafts);

  return drafts
    .map((draft, i): Report => ({
      ...draft,
      reachedBy: ways[i],
      ratings: {
        overall: dealt.overall[i]!,
        access: dealt.access[i]!,
        speed: dealt.speed[i]!,
        resolution: dealt.resolution[i]!,
        people: dealt.people[i],
        automation: dealt.automation[i],
      },
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

for (const slug of companySlugs()) {
  const company = CompanyFile.parse(readJson(paths.company(slug)));
  const reports = makeReports(slug, company.phones.length > 0);
  const resolved = reports.filter((r) => r.outcome === 'resolved').length;
  const overall = reports.reduce((sum, r) => sum + r.ratings.overall, 0) / reports.length;
  console.log(`${slug.padEnd(16)} ${reports.length} sample reports, ${Math.round((resolved / reports.length) * 100)}% resolved, overall ${overall.toFixed(1)} of 5 (same mix for every company)`);
  if (flags.has('dry-run')) continue;
  writeJson(paths.sampleReports(slug), ReportsFile.parse({ slug, reports }));
  writeJson(paths.sampleHistory(slug), ReportsFile.parse({ slug, reports: makeReports(slug, company.phones.length > 0, HISTORY) }));
}
