/**
 * Who or what picks up first, from cited facts only: the map of the AI vs. Human page, its cards, and the
 * two paths at the top of a company page. "Not confirmed" never counts as AI or as a person.
 */
import type { CompanyFile } from '../../pipeline/schema.ts';
import { href, type Company } from './data.ts';
import type { Hours } from './hours.ts';
import { SURFACE } from './labels.ts';

export type Channel = 'chat' | 'phone';
export type Door = Company['door']['phone'];

export const LANES = [
  { id: 'person', label: 'Person', note: null },
  { id: 'menu', label: 'Menu', note: null },
  { id: 'ai', label: 'AI', note: null },
  { id: 'unknown', label: 'Not confirmed', note: 'No source says who answers' },
  { id: 'none', label: 'None found', note: null },
] as const satisfies readonly { id: Door; label: string; note: string | null }[];
export const ANSWER = Object.fromEntries(LANES.map((lane) => [lane.id, lane.label])) as Record<Door, string>;

const mainLine = (f: CompanyFile) => f.phones.find((p) => p.primary) ?? null;
const reportLink = (f: CompanyFile) => `${href('/report/')}?company=${f.slug}`;
const guideLink = (f: CompanyFile) => href(`/c/${f.slug}/#guide-agent`);

/** The data files keep shortcuts to a few words. Here they are said in full. */
const spoken = (shortcut: string) => shortcut
  .replace(/^Key (?=\S+$)/, 'Press ')
  .replace(/^(\S+) members: call from linked number$/, 'If you’re a $1 member, call from the phone number on your membership');

/* ---------- evidence: what a card on the AI vs. Human page shows ---------- */

export interface Evidence {
  name: string;
  guide: string;
  sources: string;
  report: string;
  /** the number, or the name of the chat, and the documented way past it */
  phone: { name: string | null; past: string | null };
  chat: { name: string | null; past: string | null };
}
export function evidence({ facts: f }: Company): Evidence {
  const line = mainLine(f);
  return {
    name: f.shortName,
    guide: guideLink(f),
    sources: href(`/c/${f.slug}/#sources`),
    report: reportLink(f),
    phone: { name: line?.display ?? null, past: line?.shortcut ? spoken(line.shortcut) : null },
    chat: { name: f.chat.name, past: f.chat.shortcut ? spoken(f.chat.shortcut) : null },
  };
}

/* ---------- the two paths of a company page ---------- */

export interface Stop {
  kind: 'person' | 'menu' | 'ai' | 'unknown' | 'none' | 'yes' | 'no' | 'start';
  label: string;
  detail: string | null;
  hours: Hours | null;
  sources: string[];
  /** no source settles it: the stop asks the visitor instead */
  ask: boolean;
}
export interface Path {
  channel: Channel;
  title: string;
  /** empty when the company has no such channel, or we could not tell */
  stops: Stop[];
  empty: string | null;
  /** what the sources say about who picks up */
  note: string | null;
}
const stop = (part: Partial<Stop> & Pick<Stop, 'kind' | 'label'>): Stop => ({ detail: null, hours: null, sources: [], ask: part.kind === 'unknown', ...part });
/** The person at the end: solid when a source says the path gets there. */
const end = (sure: boolean, part: Partial<Stop> = {}) => stop({ kind: sure ? 'person' : 'none', label: 'A person', detail: sure ? null : 'Not confirmed', ...part });

export function paths({ facts: f, door }: Company): Path[] {
  const line = mainLine(f);
  const known = (hours: unknown) => ((hours as Hours).kind === 'unknown' ? null : (hours as Hours));

  const phone: Stop[] = [];
  if (line) {
    phone.push(stop({ kind: 'start', label: 'You call', detail: line.display, hours: known(line.hours), sources: line.sources }));
    if (line.frontDoor !== 'person') phone.push(stop({ kind: line.frontDoor, label: ANSWER[line.frontDoor], detail: line.frontDoor === 'unknown' ? 'Who answers first' : 'Answers first', sources: line.frontDoor === 'unknown' ? [] : line.sources }));
    if (line.shortcut) phone.push(stop({ kind: 'yes', label: 'Shortcut', detail: spoken(line.shortcut), sources: line.sources }));
    else if (line.frontDoor === 'ai' || line.frontDoor === 'menu') phone.push(stop({ kind: 'unknown', label: 'No shortcut found', detail: 'We couldn’t confirm one' }));
    phone.push(end(line.frontDoor === 'person' || Boolean(line.shortcut)));
  }

  const chat: Stop[] = [];
  if (f.chat.available) {
    const { frontDoor, humanHandoff, sources } = f.chat;
    chat.push(stop({ kind: 'start', label: 'You open the chat', detail: f.chat.surfaces.map((s) => SURFACE[s]).join(' + ') || 'We couldn’t find where', sources }));
    if (frontDoor !== 'person') chat.push(stop({ kind: frontDoor, label: ANSWER[frontDoor], detail: frontDoor === 'unknown' ? 'Who answers first' : f.chat.name ?? 'Answers first', sources: frontDoor === 'unknown' ? [] : sources }));
    if (frontDoor !== 'person') {
      chat.push(humanHandoff === true ? stop({ kind: 'yes', label: 'Can transfer you', detail: f.chat.shortcut, sources })
        : humanHandoff === false ? stop({ kind: 'no', label: 'Doesn’t transfer you', sources })
        : stop({ kind: 'unknown', label: 'Transfer to a person', detail: 'Not confirmed' }));
    }
    const reaches = frontDoor === 'person' || humanHandoff === true;
    chat.push(end(reaches, reaches ? { hours: known(f.chat.humanHours), detail: known(f.chat.humanHours) ? null : 'Hours not published' } : {}));
  }
  const missing = (channel: Channel, what: string) => (door[channel] === 'unknown' ? `We couldn’t confirm whether there’s ${what}.` : `We couldn’t find ${what}.`);
  return [
    { channel: 'phone', title: 'Phone', stops: phone, empty: line ? null : missing('phone', 'a customer service number'), note: line?.frontDoorNote ?? null },
    { channel: 'chat', title: 'Chat', stops: chat, empty: f.chat.available ? null : missing('chat', 'a chat'), note: f.chat.note },
  ];
}
