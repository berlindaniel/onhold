/**
 * Scores. Every number on the site that is not a raw fact is computed here,
 * from the data files alone, so anyone can reproduce it.
 *
 * Reach (0 to 100): how many documented ways there are to get to a person, and how
 * many hours a week they are staffed. A check only earns points when a cited source
 * confirms it. "Not confirmed" earns nothing and is shown as such.
 *
 * Front door (0 to 100): what answers first on the live channels.
 * person = 0, menu = 50, AI assistant = 100, averaged over the channels we can describe.
 * It describes automation. It is not part of Reach and is not a quality score.
 */
import { RATING_DIMENSIONS, REACHED_BY, type CompanyFile, type FrontDoor, type RatingDimension, type ReachedBy, type Report } from '../../pipeline/schema.ts';
import { staffedHoursPerWeek } from './hours.ts';

export type CheckStatus = 'met' | 'partial' | 'unmet' | 'unconfirmed';

export interface ReachCheck {
  id: string;
  label: string;
  points: number;
  max: number;
  status: CheckStatus;
  detail: string;
  sources: string[];
}

export interface Reach {
  score: number;
  checks: ReachCheck[];
  confirmed: number;
  /** Points tied to checks no source could settle either way. Shown beside the score, never added to it. */
  open: number;
}

export function reach(company: CompanyFile): Reach {
  const primary = company.phones.find((p) => p.primary) ?? null;
  const checks: ReachCheck[] = [];
  // When the company's own pages could not be read, a route we did not find is unsettled, not absent.
  const absent: CheckStatus = company.coverageNote ? 'unconfirmed' : 'unmet';
  const unread = company.coverageNote ? 'The company’s own pages could not be read' : null;

  checks.push(primary
    ? { id: 'phone', label: 'Publishes a customer service phone number', points: 25, max: 25, status: 'met', detail: primary.display, sources: primary.sources }
    : { id: 'phone', label: 'Publishes a customer service phone number', points: 0, max: 25, status: absent, detail: unread ?? 'No number found on the company’s own pages', sources: [] });

  const weekly = primary ? staffedHoursPerWeek(primary.hours as never) : null;
  if (!primary) {
    checks.push({ id: 'hours', label: 'Hours the main line is staffed', points: 0, max: 15, status: 'unmet', detail: 'No phone line', sources: [] });
  } else if (weekly === null) {
    checks.push({ id: 'hours', label: 'Hours the main line is staffed', points: 0, max: 15, status: 'unconfirmed', detail: 'Hours are not published', sources: primary.sources });
  } else {
    const points = Math.round((weekly / 168) * 15);
    checks.push({
      id: 'hours', label: 'Hours the main line is staffed', points, max: 15,
      status: points === 15 ? 'met' : 'partial',
      detail: weekly >= 168 ? '168 of 168 hours a week' : `${Math.round(weekly)} of 168 hours a week`,
      sources: primary.sources,
    });
  }

  const chat = company.chat;
  checks.push(
    chat.available && chat.humanHandoff === true
      ? { id: 'chat', label: 'Chat can reach a human agent', points: 20, max: 20, status: 'met', detail: chat.name ? `Through ${chat.name}` : 'Agents answer in chat', sources: chat.sources }
      : chat.available && chat.humanHandoff === null
        ? { id: 'chat', label: 'Chat can reach a human agent', points: 0, max: 20, status: 'unconfirmed', detail: 'Chat exists; no source confirms a handoff to agents', sources: chat.sources }
        : { id: 'chat', label: 'Chat can reach a human agent', points: 0, max: 20, status: 'unmet', detail: chat.available ? 'Chat is automated only' : 'No chat channel', sources: chat.sources },
  );

  const callbackLine = company.phones.find((p) => p.callback === true);
  const callbackChannel = company.channels.find((c) => c.type === 'callback');
  const callbackKnown = company.phones.some((p) => p.callback !== null) || Boolean(callbackChannel);
  checks.push(
    callbackLine || callbackChannel
      ? { id: 'callback', label: 'Offers a call back', points: 10, max: 10, status: 'met', detail: callbackChannel?.label ?? `On the ${callbackLine!.label.toLowerCase()} line`, sources: callbackChannel?.sources ?? callbackLine!.sources }
      : { id: 'callback', label: 'Offers a call back', points: 0, max: 10, status: callbackKnown ? 'unmet' : 'unconfirmed', detail: callbackKnown ? 'Not offered' : 'No source mentions one', sources: [] },
  );

  const messaging = company.channels.filter((c) => ['sms', 'messaging', 'social'].includes(c.type));
  const staffed = messaging.find((c) => c.staffedByPeople === true);
  checks.push(
    staffed
      ? { id: 'messaging', label: 'Text or social messages answered by people', points: 10, max: 10, status: 'met', detail: staffed.label, sources: staffed.sources }
      : { id: 'messaging', label: 'Text or social messages answered by people', points: 0, max: 10, status: messaging.length ? 'unconfirmed' : absent, detail: messaging.length ? 'Channel exists; staffing not confirmed' : unread ?? 'No text or social support channel on the pages we read', sources: messaging[0]?.sources ?? [] },
  );

  const inPerson = company.channels.find((c) => c.type === 'in_person');
  checks.push(
    inPerson
      ? { id: 'in-person', label: 'In-person help', points: 10, max: 10, status: 'met', detail: inPerson.label, sources: inPerson.sources }
      : { id: 'in-person', label: 'In-person help', points: 0, max: 10, status: absent, detail: unread ?? 'No stores, branches or desks listed on the pages we read', sources: [] },
  );

  const accessChannel = company.channels.find((c) => c.type === 'accessibility');
  const accessLine = company.phones.find((p) => /\b(tty|tdd|relay|asl|hearing|accessib)/i.test(`${p.label} ${p.handles.join(' ')}`));
  checks.push(
    accessChannel || accessLine
      ? { id: 'access', label: 'Accessibility route (TTY, relay or ASL)', points: 10, max: 10, status: 'met', detail: accessChannel?.label ?? accessLine!.label, sources: accessChannel?.sources ?? accessLine!.sources }
      : { id: 'access', label: 'Accessibility route (TTY, relay or ASL)', points: 0, max: 10, status: absent, detail: unread ?? 'None found on the company’s pages', sources: [] },
  );

  return {
    score: checks.reduce((sum, c) => sum + c.points, 0),
    checks,
    confirmed: checks.filter((c) => c.status !== 'unconfirmed').length,
    open: checks.filter((c) => c.status === 'unconfirmed').reduce((sum, c) => sum + c.max, 0),
  };
}

const DOOR_VALUE: Record<FrontDoor, number | null> = { person: 0, menu: 50, ai: 100, unknown: null };

export interface FrontDoorSummary {
  phone: FrontDoor | 'none';
  chat: FrontDoor | 'none';
  /** 0 = people first, 100 = AI first; null when neither channel could be described */
  index: number | null;
  label: string;
}

export function frontDoor(company: CompanyFile): FrontDoorSummary {
  const primary = company.phones.find((p) => p.primary);
  const phone: FrontDoorSummary['phone'] = primary ? primary.frontDoor : 'none';
  const chat: FrontDoorSummary['chat'] = company.chat.available ? company.chat.frontDoor : 'none';
  const values = [phone, chat]
    .map((d) => (d === 'none' ? null : DOOR_VALUE[d]))
    .filter((v): v is number => v !== null);
  const index = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
  const label = index === null ? 'Not confirmed' : index <= 20 ? 'People first' : index <= 60 ? 'Menu first' : 'AI first';
  return { phone, chat, index, label };
}

/* ---------- consumer reports ---------- */

export interface DimensionStat {
  id: RatingDimension;
  label: string;
  /** reports that rated this dimension */
  n: number;
  mean: number | null;
  /** how many gave 5, 4, 3, 2, 1, in that order */
  counts: [number, number, number, number, number];
}

export interface GroupStat<K extends string> {
  key: K;
  n: number;
  /** mean overall rating; null below MIN_REQUEST_N reports */
  mean: number | null;
  resolvedRate: number | null;
  reachedHumanRate: number | null;
  medianMinutesToHuman: number | null;
}

export interface ReportStats {
  n: number;
  /** true when every report counted is a synthetic sample */
  sample: boolean;
  counts: Record<Report['outcome'], number>;
  resolvedRate: number;
  partialRate: number;
  unresolvedRate: number;
  reachedHumanRate: number;
  medianMinutesToHuman: number | null;
  /** quartiles of the wait for a person, in minutes */
  wait: { n: number; q1: number; median: number; q3: number; max: number } | null;
  meanAiShare: number;
  meanContacts: number;
  overall: DimensionStat;
  /** every dimension except overall, in display order */
  dimensions: DimensionStat[];
  byRequest: GroupStat<Report['request']>[];
  byChannel: GroupStat<Report['channel']>[];
  /** what the reports say about each way of getting it done; the guides read this */
  guide: GuideStats;
}

/** Report findings the guides show beside the documented routes. */
export interface GuideStats {
  /** how reporters got through to a person, most used first */
  ways: { id: ReachedBy; label: string; n: number; medianMinutes: number | null }[];
  /** reports that named a way through */
  waysN: number;
  /** contacts that never reached a person, and how those ended */
  noPerson: { n: number; counts: Record<Report['outcome'], number> };
}

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
const round1 = (n: number) => Math.round(n * 10) / 10;
function quantile(sorted: number[], q: number): number {
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return Math.round(sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo));
}
function median(list: number[]): number | null {
  if (!list.length) return null;
  return quantile([...list].sort((a, b) => a - b), 0.5);
}

/** Real reports replace sample reports entirely as soon as one exists. */
export function pickReports(real: Report[], sample: Report[]): Report[] {
  return real.length ? real : sample;
}

/** A breakdown row needs this many reports before it shows an average. */
export const MIN_REQUEST_N = 3;

function dimensionStat(reports: Report[], id: RatingDimension, label: string): DimensionStat {
  const values = reports.map((r) => r.ratings[id]).filter((v): v is number => v !== null);
  return {
    id,
    label,
    n: values.length,
    mean: values.length ? round1(mean(values)) : null,
    counts: [5, 4, 3, 2, 1].map((star) => values.filter((v) => v === star).length) as DimensionStat['counts'],
  };
}

function groupStats<K extends string>(reports: Report[], keyOf: (r: Report) => K): GroupStat<K>[] {
  return [...new Set(reports.map(keyOf))]
    .map((key) => {
      const subset = reports.filter((r) => keyOf(r) === key);
      const enough = subset.length >= MIN_REQUEST_N;
      return {
        key,
        n: subset.length,
        mean: enough ? round1(mean(subset.map((r) => r.ratings.overall))) : null,
        resolvedRate: enough ? subset.filter((r) => r.outcome === 'resolved').length / subset.length : null,
        reachedHumanRate: enough ? subset.filter((r) => r.reachedHuman).length / subset.length : null,
        medianMinutesToHuman: enough ? median(subset.filter((r) => r.minutesToHuman !== null).map((r) => r.minutesToHuman!)) : null,
      };
    })
    .sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
}

export function reportStats(reports: Report[]): ReportStats | null {
  if (!reports.length) return null;
  const n = reports.length;
  const count = (pred: (r: Report) => boolean) => reports.filter(pred).length;
  const counts = {
    resolved: count((r) => r.outcome === 'resolved'),
    partial: count((r) => r.outcome === 'partial'),
    unresolved: count((r) => r.outcome === 'unresolved'),
  };
  const waits = reports.filter((r) => r.minutesToHuman !== null).map((r) => r.minutesToHuman!).sort((a, b) => a - b);
  const [overall, ...dimensions] = RATING_DIMENSIONS.map(({ id, label }) => dimensionStat(reports, id, label));
  return {
    n,
    sample: reports.every((r) => r.sample),
    counts,
    resolvedRate: counts.resolved / n,
    partialRate: counts.partial / n,
    unresolvedRate: counts.unresolved / n,
    reachedHumanRate: count((r) => r.reachedHuman) / n,
    medianMinutesToHuman: median(waits),
    wait: waits.length
      ? { n: waits.length, q1: quantile(waits, 0.25), median: quantile(waits, 0.5), q3: quantile(waits, 0.75), max: waits[waits.length - 1] }
      : null,
    meanAiShare: Math.round(mean(reports.map((r) => r.aiShare))),
    meanContacts: round1(mean(reports.map((r) => r.contacts))),
    overall,
    dimensions,
    byRequest: groupStats(reports, (r) => r.request),
    byChannel: groupStats(reports, (r) => r.channel),
    guide: guideStats(reports),
  };
}

function guideStats(reports: Report[]): GuideStats {
  const named = reports.filter((r) => r.reachedBy !== null);
  const alone = reports.filter((r) => !r.reachedHuman);
  return {
    ways: REACHED_BY
      .map(({ id, label }) => {
        const subset = named.filter((r) => r.reachedBy === id);
        return { id, label, n: subset.length, medianMinutes: median(subset.filter((r) => r.minutesToHuman !== null).map((r) => r.minutesToHuman!)) };
      })
      .filter((way) => way.n > 0)
      .sort((a, b) => b.n - a.n),
    waysN: named.length,
    noPerson: {
      n: alone.length,
      counts: {
        resolved: alone.filter((r) => r.outcome === 'resolved').length,
        partial: alone.filter((r) => r.outcome === 'partial').length,
        unresolved: alone.filter((r) => r.outcome === 'unresolved').length,
      },
    },
  };
}

/** Two-word names for the seven checks, for places where the full label would crowd the mark. */
export const REACH_SHORT: Record<string, string> = {
  phone: 'Phone number', hours: 'Staffed hours', chat: 'Agent in chat', callback: 'Call back',
  messaging: 'Messaging', 'in-person': 'In person', access: 'Accessibility',
};

/** The Reach rubric as shown on the method page. Keep in step with reach() above. */
export const REACH_RUBRIC = [
  { id: 'phone', max: 25, label: 'Publishes a customer service phone number', rule: 'Full points when a number for general customer service appears on a page we can cite.' },
  { id: 'hours', max: 15, label: 'Hours the main line is staffed', rule: 'Staffed hours a week divided by 168, times 15. A line open around the clock earns all 15. Unpublished hours earn none.' },
  { id: 'chat', max: 20, label: 'Chat can reach a human agent', rule: 'Full points when a source confirms that chat or in-app messaging can hand over to a person.' },
  { id: 'callback', max: 10, label: 'Offers a call back', rule: 'Full points when the company offers to call you, or lets you schedule a call, instead of holding.' },
  { id: 'messaging', max: 10, label: 'Text or social messages answered by people', rule: 'Full points when a text, messaging or social support channel is confirmed to be staffed.' },
  { id: 'in-person', max: 10, label: 'In-person help', rule: 'Full points when stores, branches or service desks handle support.' },
  { id: 'access', max: 10, label: 'Accessibility route', rule: 'Full points for a TTY, relay or sign-language route into support.' },
] as const;
