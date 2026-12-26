/**
 * Guides. A company's guide is derived from its cited facts by the fixed rules below, so two
 * companies with the same facts get the same guide. Nothing here is written by hand per company.
 * Reports never change the order of the routes.
 */
import type { CompanyFile } from '../../pipeline/schema.ts';
import type { Hours } from './hours.ts';
import { SURFACE } from './labels.ts';
import { answer, facts, lower, request, split, unsaid, upper, type Fact, type Row, type SceneName } from './plain.ts';

type Phone = CompanyFile['phones'][number];
type Channel = CompanyFile['channels'][number];

/** Why a route to a person ranks where it does, most direct first. The method page prints this list. */
export const ROUTE_TIERS = [
  { id: 'person', icon: 'person', label: 'Direct answer', rule: 'A person answers first, without a menu or an AI assistant.' },
  { id: 'callback', icon: 'callback', label: 'Callback', rule: 'The company calls you back.' },
  { id: 'shortcut', icon: 'phone', label: 'Phone shortcut', rule: 'You press a key or say a phrase to reach a person.' },
  { id: 'handoff', icon: 'chat', label: 'Chat transfer', rule: 'The chat can transfer you to a person.' },
  { id: 'staffed', icon: 'people', label: 'Message or visit', rule: 'People answer texts, messages, social media or email, or help you in person.' },
  { id: 'line', icon: 'phone', label: 'Main line', rule: 'You call the main number, and we haven’t found a shortcut.' },
] as const;
export type RouteTier = (typeof ROUTE_TIERS)[number]['id'];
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
  /** how a staffed channel is reached; null for phone, chat and callback */
  channel: Channel['type'] | null;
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
    channel: null,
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

  const callbackChannel = f.channels.find((c) => c.type === 'callback' && !c.about);
  const callbackLine = primaryFirst.find((p) => p.callback === true);
  if (callbackChannel) {
    routes.push({
      tier: 'callback', rank: TIER_RANK.callback, tierLabel: TIER_LABEL.callback, icon: TIER_ICON.callback, dial: false, channel: null,
      title: callbackChannel.label, detail: callbackChannel.value, tip: null, door: 'person', hours: null,
      action: callbackChannel.url ? { href: callbackChannel.url, label: 'Open', kind: 'open' } : null,
      sources: callbackChannel.sources,
    });
  } else if (callbackLine) {
    routes.push({
      tier: 'callback', rank: TIER_RANK.callback, tierLabel: TIER_LABEL.callback, icon: TIER_ICON.callback, dial: false, channel: null,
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
      tier, rank: TIER_RANK[tier], tierLabel: TIER_LABEL[tier], icon: TIER_ICON[tier], dial: false, channel: null,
      title: f.chat.name ?? 'Chat', detail: f.chat.surfaces.map((s) => SURFACE[s]).join(' + ') || null, tip: f.chat.shortcut, door: f.chat.frontDoor,
      hours: f.chat.humanHours.kind === 'unknown' ? null : (f.chat.humanHours as Hours),
      action: f.chat.url ? { href: f.chat.url, label: 'Open', kind: 'open' } : null,
      sources: f.chat.sources,
    });
  }

  const staffed = f.channels
    .filter((c) => c.staffedByPeople === true && !c.about && STAFFED_ORDER.includes(c.type))
    .sort((a, b) => STAFFED_ORDER.indexOf(a.type) - STAFFED_ORDER.indexOf(b.type));
  for (const channel of staffed) {
    routes.push({
      tier: 'staffed', rank: TIER_RANK.staffed, tierLabel: TIER_LABEL.staffed, icon: TIER_ICON.staffed, dial: false, channel: channel.type,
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

/* ---------- guides: one job, step by step, in plain words ---------- */

type Task = CompanyFile['tasks'][number];
type Path = Task['paths'][number];

/** Where a complaint goes when the company does not settle it. */
/** `reply` is how soon the company answers a complaint, from the office's own pages (read 2026-12-24). */
export const REGULATOR: Record<CompanyFile['industry'], { name: string; url: string; scope: string; reply?: string }> = {
  airline: { name: 'US Department of Transportation', url: 'https://airconsumer.dot.gov/consumer/s/oacp-form', scope: 'Air travel', reply: 'Within 60 days' },
  banking: { name: 'Consumer Financial Protection Bureau', url: 'https://www.consumerfinance.gov/complaint/', scope: 'Financial products', reply: 'Usually 15 days' },
  telecom: { name: 'Federal Communications Commission', url: 'https://consumercomplaints.fcc.gov/', scope: 'Phone + internet + TV', reply: 'Within 30 days' },
  'retail-tech': { name: 'Federal Trade Commission', url: 'https://reportfraud.ftc.gov/', scope: 'Business practices' },
  insurance: { name: 'State insurance department', url: 'https://content.naic.org/state-insurance-departments', scope: 'Insurance policies and claims' },
  utilities: { name: 'State utility commission', url: 'https://www.naruc.org/about-naruc/our-mission/regulatory-commissions/', scope: 'Electricity and gas service' },
  travel: { name: 'Federal Trade Commission', url: 'https://reportfraud.ftc.gov/', scope: 'Business practices' },
};

/** One picture of a step: one thing to do. */
export interface Frame {
  scene: SceneName;
  text: string;
  /** the name of the button to tap, drawn on the screen in the picture */
  button?: string;
  /** where on the screen it is */
  where?: string;
  /** the known steps stop here */
  gap?: true;
  /** the button of the way belongs to this picture, when it is not the first */
  opens?: true;
  /** what to call, open, tap or look for, as the company writes it; several are tapped in order */
  tags?: string[];
  /** words to say or type */
  words?: string;
}
/** One way to do a step: a row of pictures and one button. */
export interface Way {
  name: string;
  /** who or what this way is for, when it is not for everyone */
  about: string | null;
  frames: Frame[];
  action: { href: string; label: string; kind: 'call' | 'open' } | null;
  hours: Hours | null;
}
/** The steps we know end before the request is done. */
export const stops = (way: Way) => way.frames.some((frame) => frame.gap);
export interface Step {
  stage: StageId;
  title: string;
  /** things to have at hand, to tick off */
  items: string[];
  ways: Way[];
  facts: Fact[];
  /** 'next' goes on; 'person' and 'worked' ask, and a No leads to the next step */
  ask: 'next' | 'person' | 'worked';
}
export interface Journey {
  /** also the anchor of its guide */
  id: string;
  title: string;
  scene: SceneName;
  method: Task['path'];
  steps: Step[];
  sources: string[];
}

/** The steps of a request. A documented fact goes to the first step whose words match its label; the rest say how to do it. */
export const STAGES = [
  { id: 'ready', label: 'Get your things', rule: 'The list is the same for every company, plus anything extra the company asks for.' },
  { id: 'rules', label: 'Know the rules', rule: 'These are the deadlines, fees and conditions we found.' },
  { id: 'do', label: 'Do it', rule: 'One tap at a time, with each button named as the company names it. The guide says so when we don’t have the next step.' },
  { id: 'wait', label: 'Wait for the answer', rule: 'This tells you how long the company says it takes.' },
  { id: 'more', label: 'Get more help', rule: 'This shows the best way to reach a person and the government office that takes complaints.' },
] as const;
type StageId = (typeof STAGES)[number]['id'];
const TITLE = Object.fromEntries(STAGES.map((stage) => [stage.id, stage.label])) as Record<StageId, string>;

const NEEDED = /^(information needed|have ready|evidence|also needed|claim requirement|supporting documents)$/i;
const MORE = /^cfpb|escalation|arbitration|^if still stuck/i;
const WAIT = /\btime\b|acknowledgement|response|reply|status|^track$|effective date|destination|follow-up|reactivation|equipment return|no refund received|confirmation/i;
const RULES = /deadline|window|eligible|condition|scope|exclusion|\bfees?\b|cost|check first|installment|warranty|liability|notarization|sign-in|billed by|billing|price difference|\bfares?$|free cancellation|payment during|source date|booking source|after 24 hours|reopening|validity|expiry/i;
function stageOf(row: Row): StageId {
  if (NEEDED.test(row.label)) return 'ready';
  if (MORE.test(row.label)) return 'more';
  if (RULES.test(row.label) || /^not eligible/i.test(row.value)) return 'rules';
  return WAIT.test(row.label) ? 'wait' : 'do';
}

const SCENE: Record<Task['task'], SceneName> = {
  refund: 'money', change: 'change', cancel: 'cancel', dispute: 'receipt', claim: 'list', complaint: 'megaphone', close_account: 'lock',
};
const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const NUMBER = /\b(?:1-)?\d{3}-\d{3}-\d{4}\b/;
const dial = (display: string) => `tel:+1${display.replace(/\D/g, '').slice(-10)}`;
const open = (href: string): Way['action'] => ({ href, label: `Open ${hostOf(href)}`, kind: 'open' });
const PERSON: Frame = { scene: 'person', text: 'Wait for a person' };
const WRITE: Frame = { scene: 'type', text: 'Write what you need' };
const SURFACE_WORDS: Record<string, string> = { Website: 'website', App: 'app', Text: 'text message' };

/** A route to a person as pictures. */
function routeWay(route: PersonRoute): Way {
  const way = (name: string, frames: Frame[]): Way => ({
    name, about: null, frames, hours: route.hours,
    action: route.action && (route.action.kind === 'call' ? { ...route.action, label: `Call ${route.title}` } : open(route.action.href)),
  });
  const call: Frame = { scene: 'call', text: 'Call', tags: [route.title] };
  const start: Frame = { scene: 'open', text: 'Open', tags: [route.title] };
  if (route.tier === 'callback') {
    const page = route.action?.kind !== 'call';
    return way('Callback', [page ? start : call, page ? { scene: 'type', text: 'Give your phone number' } : { scene: 'say', text: 'Ask for a call back' }, { scene: 'ring', text: 'Keep your phone close with the sound on' }]);
  }
  if (route.dial) {
    if (route.tier === 'person') return way('Phone', [call, { scene: 'person', text: 'A person answers' }]);
    const key = /^Key (\w)$/.exec(route.tip ?? '');
    if (key) return way('Phone', [call, { scene: 'key', text: 'Press', tags: [key[1]] }, PERSON]);
    if (route.tip) return way('Phone', [call, { scene: 'app', text: 'Do this', tags: [route.tip] }, PERSON]);
    return way('Phone', [call, { scene: 'say', text: route.door === 'unknown' ? 'If a robot answers, say' : 'Say', words: 'agent' }, PERSON]);
  }
  if (route.icon === 'chat') {
    const typed = /^Type "(.+)"$/.exec(route.tip ?? '');
    const picked = /^Select "(.+)"$/.exec(route.tip ?? '');
    const where = route.detail?.split(' + ').map((x) => SURFACE_WORDS[x] ?? x).join(' or ');
    return way('Chat', [
      { scene: route.detail === 'App' ? 'app' : 'open', text: where ? `Open the chat (${where})` : 'Open the chat', tags: route.title === 'Chat' ? undefined : [route.title] },
      route.door === 'person' ? WRITE
        : picked ? { scene: 'tap', text: 'Tap', tags: [picked[1]] }
        : route.tip && !typed ? { scene: 'type', text: route.tip }
        : { scene: 'type', text: 'Type', words: typed?.[1] ?? 'agent' },
      PERSON,
    ]);
  }
  const named = [route.title, route.detail].filter(Boolean).join(': ');
  const answers: Frame = { scene: 'person', text: 'Wait for a person to answer' };
  switch (route.channel) {
    case 'in_person': return way('In person', [{ scene: 'store', text: 'Go here', tags: [named] }, { scene: 'person', text: 'Talk to a person' }]);
    case 'email': return way('Email', [{ scene: 'mail', text: 'Write an email', tags: [route.detail ?? route.title] }, answers]);
    case 'sms': return way('Text message', [{ scene: 'type', text: 'Send a text', tags: [(route.detail ?? route.title).replace(/^Text (?=\d)/, '')] }, answers]);
    default: return way('Message', [{ scene: 'open', text: 'Open', tags: route.detail?.includes(' > ') ? route.detail.split(' > ') : [named] }, WRITE, answers]);
  }
}

/* ---- the ways to make a request ---- */

type Kind = 'web' | 'app' | 'chat' | 'phone' | 'text' | 'email' | 'ask' | 'visit' | 'mail';
const WAY_NAME: Record<Kind, string> = {
  web: 'Website', app: 'App', chat: 'Chat', phone: 'Phone', text: 'Text message', email: 'Email', ask: 'Ask them', visit: 'In person', mail: 'Mail',
};
const ONLINE_FIRST: Kind[] = ['web', 'app', 'chat', 'phone', 'text', 'email', 'ask', 'visit', 'mail'];
const HUMAN_FIRST: Kind[] = ['phone', 'chat', 'ask', 'visit', 'web', 'app', 'text', 'email', 'mail'];

/** Where a documented start point is, by its own words. Null: it is shown as an answer instead. */
function startKind(value: string): Kind | null {
  if (NUMBER.test(value) || /^number on/i.test(value)) return 'phone';
  if (/@/.test(value)) return 'email';
  if (/^message to|^chat|\bchat$/i.test(value)) return 'chat';
  if (/^(any store|hotel front desk|(returns|membership) counter)|airport/i.test(value)) return 'visit';
  if (/customer (service|care)|representative|^your (adjuster|claim)|claim associate|administrator|department|marketplace or a broker|exchange$|^merchant$|^the |before the airline/i.test(value) && !/page$/i.test(value)) return 'ask';
  return / > |\.(com|gov)\b|page|account|\bapp\b|trips|orders|^online|form|settings|(resolution|claims) center|assistant/i.test(value) ? 'web' : null;
}
/** Which way a documented row describes, or null when it is a fact about the request. */
function kindOf(row: Row): Kind | null {
  const { value } = row;
  const base = split(row.label).base.toLowerCase();
  if (unsaid(value) || /^(not offered|accepted)$/i.test(value)) return null;
  if (base === 'prime') return /app$/.test(row.label) ? 'app' : 'web';
  if (base === 'phone') return NUMBER.test(value) || /number|location|branch|agent$|member services/i.test(value) ? 'phone' : null;
  if (/^(web|web and app|web or app|app and web|form|claim form|complaint form)$/.test(base)) return 'web';
  if (/^(app|iphone and ipad)$/.test(base)) return 'app';
  if (/^(mail|mail or fax|send to)$/.test(base)) return 'mail';
  if (base === 'email' || base === 'text') return base;
  if (/^(in person|store purchase|repair location)$/.test(base)) return 'visit';
  return base === 'start point' ? startKind(value) : null;
}

const NOTE: Frame = { scene: 'write', text: 'Write down the name and the time' };
const KEEP: Frame = { scene: 'save', text: 'Save the message you get at the end' };
const COPY: Frame = { scene: 'save', text: 'Keep a copy' };
const GAP: Frame = { scene: 'search', text: 'We don’t have the next step yet', gap: true };
const FILL: Frame = { scene: 'type', text: 'Fill in the form and send it' };
/** "profile icon" describes what to tap. Any other label is the name on it. */
const DESCRIBED = /^[a-z\d].* (icon|button|menu|arrow)\b/;
const tap = (label: string, where?: string | null): Frame => ({
  scene: 'tap', ...(DESCRIBED.test(label) ? { text: `Tap the ${label}` } : { text: `Tap “${label}”`, button: label }), ...(where && { where }),
});

/** People write a complaint, add a receipt and fill in a form. Everything else is entered. */
const verb = (what: string) => (
  /\bin an email to\b/i.test(what) ? 'Send'
    : /^(what|why|anything|the problem)\b|\b(message|email to|description|comments|question|reasons|experience|request|envelope|packing slip)\b/i.test(what) ? 'Write'
    : /\bform\b|\bevery part of\b|\bin \w+ steps$/i.test(what) ? 'Fill in'
    : /\b(files|papers|attachments|proof for|photos?|pictures|receipts?|document|copy|upload|itemized statement)\b/i.test(what) ? 'Add'
    : 'Enter');

/** One documented action as a picture. On a screen, words are typed. */
function tapFrame({ do: act, label, what, where }: Path['steps'][number], on: Path['on']): Frame {
  const place = where ? { where } : {};
  switch (act) {
    case 'open': return { scene: 'open', text: what ? `Open ${lower(what)}` : 'Open', ...(label && { tags: [label] }), ...place };
    case 'sign_in': return { scene: 'lock', text: label ? `Sign in to ${label}` : what ? `Sign in with ${lower(what)}` : 'Sign in', ...place };
    case 'tap': return tap(label!, where);
    case 'choose': return label
      ? { scene: 'tap', text: what ? `Choose ${lower(what)}` : `Choose “${label}”`, button: label, ...place }
      : { scene: 'list', text: `Choose ${lower(what!)}`, ...place };
    case 'enter': {
      const asked = /^your answers to (.+)$/i.exec(what ?? '');
      if (asked) return { scene: 'type', text: `Answer ${asked[1]}`, ...place };
      if (on === 'email') return { scene: 'write', text: `Write ${lower(what!)}` };
      return { scene: 'type', text: what ? `${verb(what)} ${lower(what)}` : `Write “${label}”`, ...place };
    }
    case 'press': return { scene: 'key', text: 'Press', tags: [label ?? what!], ...place };
    case 'say': return on === 'phone' ? { scene: 'say', text: 'Say', words: label ?? what! } : { scene: 'type', text: 'Type', words: label ?? what! };
    case 'call': return label ? { scene: 'call', text: 'Call', tags: [label] } : { scene: 'call', text: `Call ${lower(what!)}` };
  }
}
const PATH_KIND: Record<Path['on'], Kind> = { web: 'web', app: 'app', phone: 'phone', chat: 'chat', email: 'email' };

/** The company's published steps, from opening the site or the app to the end, or to where the steps stop. */
function pathWay(path: Path, task: Task, f: CompanyFile): Way {
  const page = path.url ?? `https://${f.domain}`;
  const line = f.phones.find((p) => p.primary);
  const first: Record<Path['on'], Frame> = {
    web: { scene: 'open', text: 'Open', tags: [hostOf(page)] },
    app: { scene: 'app', text: 'Open the app', tags: [f.shortName] },
    chat: { scene: 'open', text: 'Open the chat', tags: [f.chat.name ?? f.shortName] },
    phone: { scene: 'call', text: 'Call', tags: [line?.display ?? f.shortName] },
    email: { scene: 'mail', text: 'Write an email', tags: [page.replace('mailto:', '')] },
  };
  const taps = path.steps.map((step) => tapFrame(step, path.on));
  const begun = path.steps[0].do === (path.on === 'phone' ? 'call' : 'open');
  // calling 911 comes before opening the report
  const calls = begun ? 0 : Math.max(0, path.steps.findIndex((step) => step.do !== 'call'));
  const start = begun ? [] : [{ ...first[path.on], ...(calls && { opens: true as const }) }];
  const last = path.steps.at(-1)!;
  const end = (): Frame[] => {
    if (path.complete) return [path.ends ? { scene: 'done', text: 'Check for this', tags: [path.ends] } : path.on === 'email' ? COPY : KEEP];
    if (/\bform\b/i.test(last.label ?? '')) return [FILL, KEEP];
    // once the line or the chat is open, the next thing is to say what you need
    if (path.on === 'phone') return [...(last.do === 'say' ? [] : [{ scene: 'say', text: 'Say', words: request(task.label) } as const]), NOTE];
    return path.on === 'chat' || last.do === 'say' || /\b(chat|ticket|contact .*support)\b/i.test(last.label ?? '') ? [WRITE] : [GAP];
  };
  const number = path.on === 'phone' ? NUMBER.exec(path.steps.find((s) => s.do === 'call')?.label ?? line?.display ?? '')?.[0] : null;
  return {
    name: WAY_NAME[PATH_KIND[path.on]], about: path.about && upper(path.about),
    frames: [...taps.slice(0, calls), ...start, ...taps.slice(calls), ...end()],
    action: number ? { href: dial(number), label: `Call ${number}`, kind: 'call' }
      : path.on === 'email' ? { href: page, label: `Email ${page.replace('mailto:', '')}`, kind: 'open' }
      // "Open the QR code on the sign" is no page of ours to open
      : begun && !path.url ? null
      : path.on === 'web' || (path.on === 'chat' && path.url) ? open(page) : null,
    hours: null,
  };
}

function requestWay(kind: Kind, row: Row | null, task: Task, f: CompanyFile): Way {
  const value = row ? answer(row.value) : '';
  const words = request(task.label);
  const site = /^[\w.-]+\.(?:com|gov)(?:\/\S*)?/i.exec(value)?.[0].toLowerCase();
  const page = site && site === value.toLowerCase() ? `https://${site}` : task.url;
  const about = row && split(row.label).about;
  const way = (frames: Frame[], action: Way['action'] = null, hours: Hours | null = null): Way => ({ name: WAY_NAME[kind], about: about && upper(about), frames, action, hours });
  const say: Frame = { scene: 'say', text: 'Say', words };
  /** Menu names in the order they are tapped, or the one thing to look for. */
  const taps = value.split(/ > | then /).map(upper);
  const onward = (): Frame[] => {
    if (!value || value === 'Online' || page === `https://${site}`) return [GAP];
    if (taps.length > 1) return [...taps.map((label) => tap(label)), KEEP];
    const look: Frame = { scene: 'tap', text: `Look for “${value}”`, button: value };
    return /\bform\b/i.test(value) ? [look, FILL, KEEP] : [look, GAP];
  };

  switch (kind) {
    case 'web': return way([{ scene: 'open', text: 'Open', tags: [page ? hostOf(page) : `${f.shortName} website`] }, ...onward()], page ? open(page) : null);
    case 'app': {
      const named = /\bapp$/i.test(value) && taps.length === 1;
      return way([{ scene: 'app', text: 'Open the app', tags: [named ? value.replace(/( mobile)? app$/i, '') : f.shortName] }, ...(named ? [GAP] : onward())]);
    }
    case 'phone': {
      const number = NUMBER.exec(value)?.[0];
      const line = number && f.phones.find((p) => p.number.endsWith(number.replace(/\D/g, '').slice(-10)));
      return way([{ scene: 'call', text: 'Call', tags: [value.replace(/^(customer service|questions only) at /i, '')] }, say, NOTE], number ? { href: dial(number), label: `Call ${number}`, kind: 'call' } : null, line ? (line.hours as Hours) : null);
    }
    case 'chat': return way([{ scene: 'open', text: 'Open', tags: [value] }, { scene: 'type', text: 'Type', words }, KEEP], page ? open(page) : null);
    case 'text': {
      const code = /^\d{5,6}/.exec(value)?.[0];
      return way([{ scene: 'type', text: 'Send a text', tags: [value] }, { scene: 'type', text: 'Type', words }, { scene: 'save', text: 'Keep the messages' }], code ? { href: `sms:${code}`, label: `Text ${code}`, kind: 'open' } : null);
    }
    case 'email': {
      const address = /[\w.+-]+@[\w.-]+\.\w+/.exec(value)?.[0];
      return way([{ scene: 'mail', text: 'Write an email', tags: [value] }, { scene: 'type', text: 'Write', words }, COPY], address ? { href: `mailto:${address}`, label: 'Write the email', kind: 'open' } : null);
    }
    case 'visit': return way([{ scene: 'store', text: 'Go here', tags: [value] }, say, { scene: 'save', text: 'Keep the paper they give you' }]);
    case 'ask': return way([{ scene: 'person', text: 'Ask', tags: [upper(value.replace(/^The /, ''))] }, say, NOTE], page ? open(page) : null);
    case 'mail': return way([{ scene: 'write', text: 'Write what happened and what you want' }, { scene: 'mail', text: 'Send it by mail', tags: [value] }, COPY]);
  }
}

/** Every documented way to make a request, the best first, and the rows that are facts about it. */
function requestWays(rows: Row[], task: Task, f: CompanyFile, best: PersonRoute | null): { ways: Way[]; rest: Row[] } {
  const rest: Row[] = [];
  const site = task.url && hostOf(task.url);
  /** "Complain to the state" is about the office itself, so its form is the way, not an extra. */
  const official = Object.values(f.sources).some((s) => s.kind === 'regulator' && hostOf(s.url) === site);
  /** A complaint to a government office: it comes after the company's own ways and replaces none of them. */
  const isOffice = (path: Path) => !official && path.sources.every((id) => f.sources[id].kind === 'regulator');
  const found: { kind: Kind; way: Way; office?: boolean }[] = task.paths.map((path) => ({
    kind: PATH_KIND[path.on], office: isOffice(path), way: { ...pathWay(path, task, f), ...(isOffice(path) && { name: 'Government office' }) },
  }));
  /** Published steps say all that a start point says, unless they are for one special case only. */
  const covered = (kind: Kind, about: string | null) => {
    const paths = task.paths.filter((path) => PATH_KIND[path.on] === kind && !isOffice(path));
    const words = (text: string) => (text.toLowerCase().match(/[a-z\d]{3,}/g) ?? []).map((w) => w.replace(/s$/, ''));
    const same = (a: string[], b: string[]) => a.every((w) => b.includes(w)) || b.every((w) => a.includes(w));
    return paths.some((path) => !path.about || (about && same(words(about), words(path.about)))) || (!about && paths.length > 1);
  };
  for (const row of rows) {
    const kind = kindOf(row);
    if (!kind) { rest.push(row); continue; }
    if (covered(kind, split(row.label).about)) continue;
    const way = requestWay(kind, row, task, f);
    // a second row for the same way says more about it
    if (found.some((x) => !x.office && x.kind === kind && x.way.about === way.about)) rest.push(row);
    else found.push({ kind, way });
  }
  if (task.url && !found.some((x) => x.way.action?.kind === 'open')) found.push({ kind: 'web', way: requestWay('web', null, task, f) });
  const order = task.path === 'contact' ? HUMAN_FIRST : ONLINE_FIRST;
  // a way that leads to the end comes before one that stops half way, and published steps keep their own order
  const rank = (x: (typeof found)[number]) => (task.path !== 'contact' && x.office !== undefined ? -1 : order.indexOf(x.kind));
  found.sort((a, b) => Number(a.office ?? false) - Number(b.office ?? false) || Number(stops(a.way)) - Number(stops(b.way)) || Number(Boolean(a.way.about)) - Number(Boolean(b.way.about)) || rank(a) - rank(b));
  // "Open the site" and nothing more helps nobody who has another way
  const bare = (way: Way) => stops(way) && way.frames.length < 3;
  const useful = found.filter((x) => !bare(x.way));
  const ways = (useful.length ? useful : found).map((x) => x.way);
  if (!ways.length && best) ways.push(routeWay(best));
  // "Not published" helps nobody who has a way in front of them
  return { ways, rest: ways.length ? rest.filter((row) => !unsaid(row.value)) : rest };
}

const CONTACT_TITLE: Record<RouteTier, string> = {
  person: 'Call and a person answers', callback: 'Ask them to call you', shortcut: 'Call and use the shortcut',
  handoff: 'Chat and ask for a person', staffed: 'Send a message', line: 'Call the main number',
};
/** A step names what to do, so a branch or an email address is not called a message. */
function contactTitle(route: PersonRoute): string {
  if (route.tier === 'person' && !route.dial) return 'Chat with a person';
  if (route.channel === 'in_person') return 'Go and see them';
  if (route.channel === 'email') return 'Write an email';
  return route.channel === 'sms' ? 'Send a text' : CONTACT_TITLE[route.tier];
}

/** Every guide of a company: reaching a person first, then its documented requests. */
export function journeys(f: CompanyFile): Journey[] {
  const routes = personRoutes(f);
  let staffed = 0;
  const shown = routes.filter((route) => route.tier !== 'staffed' || ++staffed <= STAFFED_SHOWN);
  const best = routes[0] ?? null;
  const regulator = REGULATOR[f.industry];

  const contact: Journey = {
    id: 'guide-agent',
    title: 'Talk to a person',
    scene: 'person',
    method: 'contact',
    sources: [...new Set(shown.flatMap((route) => route.sources))],
    steps: shown.map((route): Step => ({
      stage: 'do',
      title: contactTitle(route),
      items: [], ways: [routeWay(route)], facts: [], ask: 'person',
    })),
  };

  const office: Way = {
    name: 'Government office', about: null, hours: null,
    frames: [
      { scene: 'office', text: 'Ask this government office', tags: [regulator.name] },
      { scene: 'write', text: `Write what happened with ${f.shortName}` },
      { scene: 'save', text: 'Keep your case number' },
    ],
    action: open(regulator.url),
  };

  const requests = f.tasks.map((task): Journey => {
    const rows = (id: StageId) => task.specs.filter((row) => stageOf(row) === id);
    const make = requestWays(rows('do'), task, f, best);
    const step = (stage: StageId, part: Partial<Step>): Step => ({ stage, title: TITLE[stage], items: [], ways: [], facts: [], ask: 'next', ...part });
    // Nobody waits for an answer to a request they could not finish: how long it takes is then a rule, and No leads to a person.
    const stuck = make.ways.length > 0 && make.ways.every(stops);
    const times = rows('wait').filter((row) => !unsaid(row.value));
    const wait = stuck ? [] : times;
    const rules = [...rows('rules'), ...(stuck ? times : [])];
    const steps: Step[] = [
      step('ready', { items: ['Your account or order number', 'The dates', 'A pen and paper', ...rows('ready').map((row) => answer(row.value))] }),
      ...(rules.length ? [step('rules', { facts: facts(rules) })] : []),
      step('do', { title: task.label, ways: make.ways, facts: facts(make.rest), ask: wait.length ? 'next' : 'worked' }),
      ...(wait.length ? [step('wait', {
        ways: [{ name: 'Wait', about: null, action: null, hours: null, frames: [{ scene: 'save', text: 'Keep your proof in a safe place' }, { scene: 'calendar', text: 'Mark the last day on your calendar' }] }],
        facts: facts(wait), ask: 'worked',
      })] : []),
      step('more', { ways: [...(best ? [{ ...routeWay(best), name: 'Talk to a person' }] : []), office], facts: facts(rows('more')), ask: 'worked' }),
    ];
    return { id: `guide-${slugify(task.label)}`, title: task.label, scene: SCENE[task.task], method: task.path, sources: [...new Set([...task.sources, ...task.paths.flatMap((path) => path.sources)])], steps };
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
