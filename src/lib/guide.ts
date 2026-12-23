/**
 * Guides. A company's guide is derived from its cited facts by the fixed rules below, so two
 * companies with the same facts get the same guide. Nothing here is written by hand per company.
 * Reports never change the order of the routes: the page shows what reports say beside them.
 */
import type { CompanyFile } from '../../pipeline/schema.ts';
import type { Hours } from './hours.ts';
import { SURFACE } from './labels.ts';

type Phone = CompanyFile['phones'][number];
type Channel = CompanyFile['channels'][number];

/** Why a route to a person ranks where it does, most direct first. The method page prints this list. */
export const ROUTE_TIERS = [
  { id: 'person', icon: 'person', label: 'Person answers', rule: 'A source says a person answers first, with no menu or assistant in front.' },
  { id: 'callback', icon: 'callback', label: 'Call back', rule: 'The company offers to call you, or lets you book a call, so you do not wait on hold.' },
  { id: 'shortcut', icon: 'phone', label: 'Shortcut', rule: 'A source documents the key or phrase that gets past the menu to an agent.' },
  { id: 'handoff', icon: 'chat', label: 'Chat handover', rule: 'A source confirms that the chat can pass you to a human agent, whatever answers first.' },
  { id: 'staffed', icon: 'people', label: 'Staffed channel', rule: 'A text, messaging, social, email or in-person channel that a source says people answer.' },
  { id: 'line', icon: 'phone', label: 'Main line', rule: 'The main phone line, when no source documents a quicker way to an agent on it.' },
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
  /** number, handle or short code, when the route has one */
  detail: string | null;
  /** the documented way through, in the source's words; never written by us */
  tip: string | null;
  /** what answers first on this route */
  door: 'person' | 'menu' | 'ai' | 'unknown';
  hours: Hours | null;
  /** call: dial it. open: the company's own page for it. jump: more about it further down our page. */
  action: { href: string; label: string; kind: 'call' | 'open' | 'jump' } | null;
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
    title: `Call ${line.display}`,
    detail: line.label,
    tip: line.humanRoute,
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
      title: 'Call back offered', detail: `${callbackLine.label}, ${callbackLine.display}`, tip: null, door: 'person', hours: null,
      action: { href: `tel:${callbackLine.number}`, label: 'Call', kind: 'call' },
      sources: callbackLine.sources,
    });
  }

  for (const line of primaryFirst) if (line.humanRoute) addPhone(line, 'shortcut');

  if (f.chat.available && f.chat.humanHandoff === true) {
    const tier: RouteTier = f.chat.frontDoor === 'person' ? 'person' : 'handoff';
    routes.push({
      tier, rank: TIER_RANK[tier], tierLabel: TIER_LABEL[tier], icon: TIER_ICON[tier], dial: false,
      title: f.chat.name ?? 'Chat', detail: f.chat.surfaces.map((s) => SURFACE[s]).join(', ') || null, tip: null, door: f.chat.frontDoor,
      hours: f.chat.humanHours.kind === 'unknown' ? null : (f.chat.humanHours as Hours),
      // no source gives a link that starts the chat, so the row points at what we know about it
      action: { href: '#chat', label: 'Details', kind: 'jump' },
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

export interface SelfServe {
  /** can be finished on the web or in the app */
  online: CompanyFile['tasks'];
  /** starts online, some cases need an agent */
  mixed: CompanyFile['tasks'];
  /** needs a call, chat or visit: do not look for a form */
  contact: CompanyFile['tasks'];
  /** no source says how */
  unknown: CompanyFile['tasks'];
  assistant: { name: string | null; door: 'person' | 'menu' | 'ai' | 'unknown'; surfaces: CompanyFile['chat']['surfaces']; signIn: boolean | null; sources: string[] } | null;
}

/** What can be done without talking to anyone, from the cited task facts. */
export function selfServe(f: CompanyFile): SelfServe {
  const by = (path: CompanyFile['tasks'][number]['path']) => f.tasks.filter((t) => t.path === path);
  return {
    online: by('online'),
    mixed: by('mixed'),
    contact: by('contact'),
    unknown: by('unknown'),
    assistant: f.chat.available && f.chat.frontDoor !== 'person'
      ? { name: f.chat.name, door: f.chat.frontDoor, surfaces: f.chat.surfaces, signIn: f.chat.loginRequired, sources: f.chat.sources }
      : null,
  };
}
