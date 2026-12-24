/**
 * Guides. A company's guide is derived from its cited facts by the fixed rules below, so two
 * companies with the same facts get the same guide. Nothing here is written by hand per company.
 * Reports never change the order of the routes.
 */
import type { CompanyFile } from '../../pipeline/schema.ts';
import type { Hours } from './hours.ts';
import { SURFACE } from './labels.ts';

type Phone = CompanyFile['phones'][number];
type Channel = CompanyFile['channels'][number];

/** Why a route to a person ranks where it does, most direct first. The method page prints this list. */
export const ROUTE_TIERS = [
  { id: 'person', icon: 'person', label: 'Direct answer', rule: 'Human first. No menu. No assistant.' },
  { id: 'callback', icon: 'callback', label: 'Callback', rule: 'Outbound call from company' },
  { id: 'shortcut', icon: 'phone', label: 'Phone shortcut', rule: 'Documented key or phrase for human' },
  { id: 'handoff', icon: 'chat', label: 'Chat transfer', rule: 'Confirmed transfer from chat to human' },
  { id: 'staffed', icon: 'people', label: 'Staffed channel', rule: 'Human-staffed text or message or social or email or in-person channel' },
  { id: 'line', icon: 'phone', label: 'Main line', rule: 'Main phone number without documented shortcut' },
] as const;
export type RouteTier = (typeof ROUTE_TIERS)[number]['id'];
/** The step of the guide that tries a route of each tier. */
const ROUTE_ACTION: Record<RouteTier, string> = {
  person: 'Call a human directly', callback: 'Request a callback', shortcut: 'Use the phone shortcut',
  handoff: 'Ask chat for a human', staffed: 'Try a staffed channel', line: 'Call the main line',
};
const TIER_RANK = Object.fromEntries(ROUTE_TIERS.map((tier, i) => [tier.id, i])) as Record<RouteTier, number>;
const TIER_LABEL = Object.fromEntries(ROUTE_TIERS.map((tier) => [tier.id, tier.label])) as Record<RouteTier, string>;
const TIER_ICON = Object.fromEntries(ROUTE_TIERS.map((tier) => [tier.id, tier.icon])) as Record<RouteTier, (typeof ROUTE_TIERS)[number]['icon']>;

export interface PersonRoute {
  tier: RouteTier;
  /** 0 = most direct */
  rank: number;
  tierLabel: string;
  /** one icon per tier, the same in the chart, its key and the guide */
  icon: (typeof ROUTE_TIERS)[number]['icon'];
  /** true when the title is a phone number to dial */
  dial: boolean;
  title: string;
  /** number, handle or short code, when the route has one */
  detail: string | null;
  /** the documented instruction, e.g. "Key 0"; only what a source states */
  tip: string | null;
  /** what answers first on this route */
  door: 'person' | 'menu' | 'ai' | 'unknown';
  hours: Hours | null;
  /** call: dial it. open: the company's own page for it. */
  action: { href: string; label: string; kind: 'call' | 'open' } | null;
  sources: string[];
}

/** Staffed channel types that count as a way to a person, in the order they are listed. */
const STAFFED_ORDER: Channel['type'][] = ['messaging', 'sms', 'social', 'email', 'in_person'];
/** The guide lists this many staffed channels; the rest stay in the channel table. */
export const STAFFED_SHOWN = 1;

function phoneRoute(line: Phone, tier: RouteTier): PersonRoute {
  return {
    tier,
    rank: TIER_RANK[tier],
    tierLabel: TIER_LABEL[tier],
    icon: TIER_ICON[tier],
    dial: true,
    title: line.display,
    detail: line.label,
    tip: line.shortcut,
    door: line.frontDoor,
    hours: line.hours as Hours,
    action: { href: `tel:${line.number}`, label: 'Call', kind: 'call' },
    sources: line.sources,
  };
}

/** Every documented route to a person, most direct first. */
export function personRoutes(f: CompanyFile): PersonRoute[] {
  const routes: PersonRoute[] = [];
  const used = new Set<string>();
  const addPhone = (line: Phone, tier: RouteTier) => {
    if (used.has(line.id)) return;
    used.add(line.id);
    routes.push(phoneRoute(line, tier));
  };
  const primaryFirst = [...f.phones].sort((a, b) => Number(b.primary) - Number(a.primary));

  for (const line of primaryFirst) if (line.frontDoor === 'person') addPhone(line, 'person');

  const callbackChannel = f.channels.find((c) => c.type === 'callback');
  const callbackLine = primaryFirst.find((p) => p.callback === true);
  if (callbackChannel) {
    routes.push({
      tier: 'callback', rank: TIER_RANK.callback, tierLabel: TIER_LABEL.callback, icon: TIER_ICON.callback, dial: false,
      title: callbackChannel.label, detail: callbackChannel.value, tip: null, door: 'person', hours: null,
      action: callbackChannel.url ? { href: callbackChannel.url, label: 'Open', kind: 'open' } : null,
      sources: callbackChannel.sources,
    });
  } else if (callbackLine) {
    routes.push({
      tier: 'callback', rank: TIER_RANK.callback, tierLabel: TIER_LABEL.callback, icon: TIER_ICON.callback, dial: false,
      title: callbackLine.display, detail: callbackLine.label, tip: null, door: 'person', hours: null,
      action: { href: `tel:${callbackLine.number}`, label: 'Call', kind: 'call' },
      sources: callbackLine.sources,
    });
  }

  for (const line of primaryFirst) if (line.humanRoute) addPhone(line, 'shortcut');

  // a chat that no source places anywhere cannot be opened, so it is not a route
  if (f.chat.available && f.chat.humanHandoff === true && (f.chat.surfaces.length || f.chat.url)) {
    const tier: RouteTier = f.chat.frontDoor === 'person' ? 'person' : 'handoff';
    routes.push({
      tier, rank: TIER_RANK[tier], tierLabel: TIER_LABEL[tier], icon: TIER_ICON[tier], dial: false,
      title: f.chat.name ?? 'Chat', detail: f.chat.surfaces.map((s) => SURFACE[s]).join(' + ') || null, tip: f.chat.shortcut, door: f.chat.frontDoor,
      hours: f.chat.humanHours.kind === 'unknown' ? null : (f.chat.humanHours as Hours),
      action: f.chat.url ? { href: f.chat.url, label: 'Open', kind: 'open' } : null,
      sources: f.chat.sources,
    });
  }

  const staffed = f.channels
    .filter((c) => c.staffedByPeople === true && STAFFED_ORDER.includes(c.type))
    .sort((a, b) => STAFFED_ORDER.indexOf(a.type) - STAFFED_ORDER.indexOf(b.type));
  for (const channel of staffed) {
    routes.push({
      tier: 'staffed', rank: TIER_RANK.staffed, tierLabel: TIER_LABEL.staffed, icon: TIER_ICON.staffed, dial: false,
      title: channel.label, detail: channel.value, tip: null, door: 'person', hours: null,
      action: channel.url ? { href: channel.url, label: 'Open', kind: 'open' } : null,
      sources: channel.sources,
    });
  }

  const primary = f.phones.find((p) => p.primary);
  if (primary) addPhone(primary, 'line');

  // Array.prototype.sort is stable, so routes in one tier keep the order they were found in.
  return routes.sort((a, b) => a.rank - b.rank);
}

/* ---------- journeys: one request, step by step ---------- */

type Task = CompanyFile['tasks'][number];

/** Where a complaint goes when the company does not settle it. */
export const REGULATOR: Record<CompanyFile['industry'], { name: string; url: string; scope: string }> = {
  airline: { name: 'US Department of Transportation', url: 'https://airconsumer.dot.gov/consumer/s/oacp-form', scope: 'Air travel' },
  banking: { name: 'Consumer Financial Protection Bureau', url: 'https://www.consumerfinance.gov/complaint/', scope: 'Financial products' },
  telecom: { name: 'Federal Communications Commission', url: 'https://consumercomplaints.fcc.gov/', scope: 'Phone + internet + TV' },
  'retail-tech': { name: 'Federal Trade Commission', url: 'https://reportfraud.ftc.gov/', scope: 'Business practices' },
  insurance: { name: 'State insurance department', url: 'https://content.naic.org/state-insurance-departments', scope: 'Insurance policies and claims' },
  utilities: { name: 'State utility commission', url: 'https://www.naruc.org/about-naruc/our-mission/regulatory-commissions/', scope: 'Electricity and gas service' },
  travel: { name: 'Federal Trade Commission', url: 'https://reportfraud.ftc.gov/', scope: 'Business practices' },
};

export interface Tip {
  text: string;
  /** source keys of a documented tip; empty = general practice, the same for every company */
  sources: string[];
}
export interface Step {
  title: string;
  rows: { label: string; value: string }[];
  /** a way to an agent, shown with its number, live status and hours */
  route: PersonRoute | null;
  links: string[];
  tips: Tip[];
}
export interface Journey {
  /** also the anchor of its panel */
  id: string;
  title: string;
  method: Task['path'];
  steps: Step[];
  sources: string[];
}

/** The four stages of a request. A documented fact goes to the first stage whose words match its label; the rest say where to start. */
export const STAGES = [
  { id: 'check', label: 'Check the terms', rule: 'Deadlines + fees + conditions', tip: 'Have your order or account number and dates ready' },
  { id: 'start', label: 'Send the request', rule: 'Documented page or number', tip: 'Screenshot your confirmation' },
  { id: 'track', label: 'Track the result', rule: 'Documented times', tip: 'Set a reminder for the last day of the stated time' },
  { id: 'escalate', label: 'Escalate if stuck', rule: 'First route to human + regulator', tip: 'Write down the name and time and case number' },
] as const;
const ESCALATE = /^cfpb|escalation|arbitration/i;
const TRACK = /\btime\b|acknowledgement|response|reply|status update|effective date|destination|follow-up|validity|expiry|reactivation|equipment return|no refund received/i;
const CHECK = /deadline|window|eligible|condition|scope|exclusion|\bfee\b|installment|warranty|liability|notarization|information needed|sign-in|billed by|billing|price difference|\bfares?$|free cancellation|payment during|source date|booking source|after 24 hours|reopening/i;
function stageOf(row: Step['rows'][number]): (typeof STAGES)[number]['id'] {
  if (ESCALATE.test(row.label)) return 'escalate';
  if (CHECK.test(row.label) || /^not eligible/i.test(row.value)) return 'check';
  return TRACK.test(row.label) ? 'track' : 'start';
}

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const general = (text: string): Tip => ({ text, sources: [] });
/** Documented ways past the first menu or assistant. */
function shortcuts(f: CompanyFile): Tip[] {
  const tips = f.phones.filter((p) => p.shortcut).map((p): Tip => ({ text: `${p.display}: ${p.shortcut}`, sources: p.sources }));
  if (f.chat.available && f.chat.shortcut) tips.push({ text: `Chat: ${f.chat.shortcut}`, sources: f.chat.sources });
  return tips;
}

/** Every guide of a company: agent contact first, then its documented requests, then the regulator. */
export function journeys(f: CompanyFile): Journey[] {
  const routes = personRoutes(f);
  let staffed = 0;
  const shown = routes.filter((route) => route.tier !== 'staffed' || ++staffed <= STAFFED_SHOWN);
  const best = routes[0] ?? null;
  const regulator = REGULATOR[f.industry];
  const agency = [{ label: 'Regulator', value: regulator.name }, { label: 'Regulator scope', value: regulator.scope }];
  const ways = shortcuts(f);
  const stage = (id: (typeof STAGES)[number]['id']) => STAGES.find((x) => x.id === id)!;

  const contact: Journey = {
    id: 'guide-agent',
    title: 'Reach a human',
    method: 'contact',
    sources: [...new Set(shown.flatMap((route) => route.sources))],
    steps: shown.map((route): Step => ({
      title: route.tier === 'person' && !route.dial ? 'Chat with a human' : ROUTE_ACTION[route.tier],
      rows: [],
      route,
      links: [],
      tips: [
        ...(route.tip ? [{ text: route.tip, sources: route.sources }] : route.door === 'ai' || route.door === 'menu' ? [general('Say "agent" first')] : []),
        general(route.tier === 'callback' ? 'Keep your phone nearby with the sound on' : stage('escalate').tip),
      ],
    })),
  };

  const requests = f.tasks.map((task): Journey => {
    const rows = (id: string) => task.specs.filter((row) => stageOf(row) === id);
    const start = rows('start');
    const steps: Step[] = [
      { title: stage('check').label, rows: rows('check'), route: null, links: [], tips: [general(stage('check').tip)] },
      {
        title: stage('start').label,
        rows: start.length ? start : task.url ? [] : [{ label: 'Start point', value: 'Not published' }],
        route: task.url ? null : best,
        links: task.url ? [task.url] : [],
        tips: [...(task.path === 'online' ? [] : ways), general(stage('start').tip)],
      },
      { title: stage('track').label, rows: rows('track'), route: null, links: [], tips: [general(stage('track').tip)] },
      { title: stage('escalate').label, rows: [...rows('escalate'), ...agency], route: best, links: [regulator.url], tips: [...ways, general(stage('escalate').tip)] },
    ];
    return {
      id: `guide-${slugify(task.label)}`,
      title: task.label,
      method: task.path,
      sources: task.sources,
      // a stage without documented facts is left out
      steps: steps.filter((step) => step.rows.length || step.links.length || step.route),
    };
  });
  return contact.steps.length ? [contact, ...requests] : requests;
}

/* ---------- chat menu ---------- */

export interface ChatOption {
  label: string;
  detail: string;
  href: string;
  door: PersonRoute['door'];
}
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');

/** The company's own contact page, from the pages the collector reads. */
export function contactPage(f: CompanyFile): string | null {
  const own = f.seeds.filter((url) => hostOf(url) === f.domain || hostOf(url).endsWith(`.${f.domain}`));
  return own.find((url) => /\/contact(-us)?(\/|$)/.test(url)) ?? own.find((url) => /contact|need-help|customer-service/.test(url)) ?? own[0] ?? null;
}

/** A link for a channel: its page, or its published handle or short code. */
function channelLink(c: Channel): string | null {
  if (c.url) return c.url;
  const value = c.value ?? '';
  if (/^X\b/.test(c.label) && value.startsWith('@')) return `https://x.com/${value.slice(1)}`;
  if (/^facebook\.com\//i.test(value)) return `https://www.${value.toLowerCase().slice(0, 13)}${value.slice(13)}`;
  const code = /^Text (\d+)$/.exec(value);
  return code ? `sms:${code[1]}` : null;
}

/** Every documented way to write to the company. An option without a link of its own leads to its details on the page. */
export function chatOptions(f: CompanyFile): ChatOption[] {
  const door = (c: Channel): ChatOption['door'] => (c.staffedByPeople === true ? 'person' : c.staffedByPeople === false ? 'ai' : 'unknown');
  const channels = f.channels
    .filter((c) => ['messaging', 'sms', 'social'].includes(c.type))
    .map((c): ChatOption => {
      const href = channelLink(c);
      return { label: c.label, detail: c.value ?? (href ? hostOf(href) : 'Details'), href: href ?? '#channels', door: door(c) };
    });
  const page = f.chat.url ?? contactPage(f);
  const own: ChatOption[] = [];
  if (f.chat.available) {
    const web = f.chat.surfaces.includes('web');
    // the same page under its published name says more
    if (web && page && !channels.some((c) => c.href === page)) own.push({ label: 'Website chat', detail: hostOf(page), href: page, door: f.chat.frontDoor });
    if (f.chat.surfaces.includes('app')) {
      const link = f.channels.find((c) => c.type === 'app' && c.url)?.url ?? (web ? null : page);
      own.push({ label: 'App chat', detail: link ? hostOf(link) : 'Details', href: link ?? '#chat', door: f.chat.frontDoor });
    }
  }
  return [...own, ...channels];
}
