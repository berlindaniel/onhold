/** Display names. Descriptors only: no sentences, no commas. */
import type { CompanyFile, RatingDimension, ReachedBy, Report } from '../../pipeline/schema.ts';

/** Where a chat or assistant lives. */
export const SURFACE: Record<CompanyFile['chat']['surfaces'][number], string> = {
  web: 'Website', app: 'App', sms: 'Text', imessage: 'iMessage', whatsapp: 'WhatsApp', facebook: 'Messenger', x: 'X',
};

export const REQUEST: Record<Report['request'], string> = {
  refund: 'Refund', change: 'Change', cancel: 'Cancellation', dispute: 'Dispute',
  billing: 'Billing', technical: 'Technical', other: 'Other',
};
export const CHANNEL: Record<Report['channel'], string> = {
  phone: 'Phone', chat: 'Chat', app: 'Website or app', sms: 'Text', social: 'Social', email: 'Email', in_person: 'In person',
};
/** The same words as the report form, so a visitor finds what they answered. */
export const OUTCOME: Record<Report['outcome'], string> = {
  resolved: 'Fixed',
  partial: 'Partly fixed',
  unresolved: 'Not fixed',
};
export const OUTCOME_ORDER: Report['outcome'][] = ['resolved', 'partial', 'unresolved'];

/** Who or what answers a channel first. */
export const DOOR = { person: 'Human', menu: 'Menu', ai: 'AI', unknown: 'Not confirmed', none: 'None found' } as const;

/** How a request gets done. */
export const METHOD = {
  online: { kind: 'yes', label: 'Online' },
  mixed: { kind: 'partial', label: 'Online + human' },
  contact: { kind: 'person', label: 'Human' },
  unknown: { kind: 'unknown', label: 'Not confirmed' },
} as const satisfies Record<CompanyFile['tasks'][number]['path'], { kind: string; label: string }>;

export const CHANNEL_TYPE: Record<CompanyFile['channels'][number]['type'], string> = {
  sms: 'Text', messaging: 'Message', email: 'Email', form: 'Web form', social: 'Social', community: 'Forum',
  callback: 'Callback', in_person: 'In person', mail: 'Mail', accessibility: 'Accessibility', app: 'App',
};

/** Shown names for the rating categories. The schema labels stay as they are: the issue ingester matches on them. */
export const CATEGORY: Record<RatingDimension, { label: string; measures: string }> = {
  overall: { label: 'Overall', measures: 'How the whole experience went' },
  access: { label: 'Getting through', measures: 'How easy it was to reach the right place' },
  speed: { label: 'Speed', measures: 'How customers felt about the wait' },
  resolution: { label: 'Result', measures: 'How much of what they asked for they got' },
  people: { label: 'Human help', measures: 'How much the person helped' },
  automation: { label: 'Bot or menu', measures: 'How much the bot or menu helped' },
};
export const WAY: Record<ReachedBy, string> = {
  answered: 'Direct answer', asked: 'Spoken or typed request', key: 'Key press', callback: 'Callback', handed: 'Transfer', other: 'Other',
};
