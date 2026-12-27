/**
 * Source of truth for every data file under data/.
 *
 * data/companies/<slug>.json   CompanyFile    curated, cited facts (people or agents write these)
 * data/observed/<slug>.json    ObservedFile   what the crawler saw on the company's own pages
 * data/public-record/<slug>.json PublicRecord official complaint datasets (CFPB, DOT)
 * data/reports/<slug>.json     ReportsFile    consumer reports, from GitHub issues (gh-) or the database (db-)
 * data/snapshots/<slug>.json   SnapshotsFile  one row per day, pulled from the database
 * data/reports-sample/<slug>.json ReportsFile synthetic sample reports (sample: true on each)
 * data/reports-sample/history/<slug>.json ReportsFile older synthetic reports, for the trend graphs only
 *
 * Rule for curated facts: a field is only filled when a cited source says so.
 * Anything not confirmed is null / "unknown". Never guess.
 */
import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, 'HH:MM, 24h clock');
/** Text shown as is on the site: a descriptor, never a sentence. No commas, no semicolons, no full stop at the end. */
const descriptor = (max: number) => z.string().min(1).max(max).regex(/^[^,;]*[^,;.]$/, 'write a descriptor: no commas, semicolons or closing full stop');
const sourceRefs = z.array(z.string()).min(1, 'cite at least one source id');

export const Day = z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);

/**
 * Opening hours.
 * - always:  staffed 24 hours a day, 7 days a week
 * - weekly:  spans in the given IANA timezone. tz "local" means the company states
 *            hours in the caller's own local time (e.g. "7am-10pm local time").
 *            A span that crosses midnight is split into two spans.
 * - unknown: the company does not publish hours for this line
 */
export const Hours = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('always') }),
  z.object({
    kind: z.literal('weekly'),
    tz: z.string(),
    spans: z.array(z.object({ days: z.array(Day).min(1), open: hhmm, close: hhmm })).min(1),
  }),
  z.object({ kind: z.literal('unknown') }),
]);

/**
 * What answers first on a channel.
 * - person:  a human picks up / replies first, no automated gate
 * - menu:    a scripted phone tree or button menu (touch-tone or fixed speech prompts)
 * - ai:      a conversational assistant (natural language, virtual agent, LLM or NLU bot)
 * - unknown: no source describes it
 */
export const FrontDoor = z.enum(['person', 'menu', 'ai', 'unknown']);

export const Source = z.object({
  title: z.string(),
  url: z.string().url(),
  publisher: z.string(),
  kind: z.enum(['company', 'regulator', 'press', 'research']),
  checkedAt: isoDate,
});

export const PhoneLine = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Short name of the line, e.g. "Reservations", "Credit cards", "Fraud" */
  label: z.string(),
  /** E.164, e.g. "+18002211212" */
  number: z.string().regex(/^\+\d{8,15}$/),
  /** As a US caller would dial it, e.g. "800-221-1212" */
  display: z.string(),
  /** Vanity form if the company promotes one, e.g. "1-800-I-FLY-SWA" */
  vanity: z.string().nullable().default(null),
  /** One line per company is primary: the general customer service number. None only when coverageNote says it could not be confirmed. */
  primary: z.boolean(),
  /** Who a primary line serves when that is not every US customer, e.g. "California" or "Plans through work". The site prints it beside the number and lists every line instead of offering a direct call. */
  area: descriptor(40).nullable().default(null),
  /** Short tags for what the line handles, e.g. ["Changes", "Refunds"] */
  handles: z.array(z.string()).default([]),
  hours: Hours,
  frontDoor: FrontDoor,
  /** One plain sentence on what the caller meets first, from a source. Optional. */
  frontDoorNote: z.string().nullable().default(null),
  /** Does the company offer to call back instead of holding? null = no source says */
  callback: z.boolean().nullable().default(null),
  /** Documented way to get to a person on this line, quoted or paraphrased from a source */
  humanRoute: z.string().nullable().default(null),
  /** humanRoute as an instruction the site prints, e.g. "Key 0". Only what the source documents. */
  shortcut: descriptor(40).nullable().default(null),
  sources: sourceRefs,
});

export const Chat = z.object({
  /** Is there any chat or in-app messaging for customer support? */
  available: z.boolean(),
  /** Product name of the assistant if it has one, e.g. "Erica", "Eno", "Xfinity Assistant" */
  name: z.string().nullable().default(null),
  surfaces: z.array(z.enum(['web', 'app', 'sms', 'imessage', 'whatsapp', 'facebook', 'x'])).default([]),
  /** The company's own page where the chat opens. null when it lives only in the app or no page is known to open it */
  url: z.string().url().nullable().default(null),
  frontDoor: FrontDoor,
  /** Can a chat reach a human agent? true / false / null = no source says */
  humanHandoff: z.boolean().nullable(),
  /** Hours when human agents staff chat */
  humanHours: Hours,
  /** Is signing in required to chat? */
  loginRequired: z.boolean().nullable().default(null),
  /** Technology vendor only when publicly documented (press release, vendor case study) */
  vendor: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
  /** Documented words that get to an agent in chat, e.g. 'Type "Live Agent"' */
  shortcut: descriptor(40).nullable().default(null),
  sources: z.array(z.string()),
});

export const Channel = z.object({
  type: z.enum([
    'sms', 'messaging', 'email', 'form', 'social', 'community',
    'callback', 'in_person', 'mail', 'accessibility', 'app',
  ]),
  label: z.string(),
  /** Handle, short code, address or similar, e.g. "@DeltaAssist", "Text 266278" */
  value: z.string().nullable().default(null),
  url: z.string().url().nullable().default(null),
  /** Set when the channel is for one product or case only, e.g. "Auto finance". It is then listed, but never offered as the way to a person. */
  about: descriptor(40).nullable().default(null),
  /** Is this channel answered by people? null = no source says */
  staffedByPeople: z.boolean().nullable().default(null),
  note: z.string().nullable().default(null),
  sources: sourceRefs,
});

/** One action on one screen. Only what the source states; nothing obvious is added. */
export const Tap = z.object({
  do: z.enum(['open', 'sign_in', 'tap', 'choose', 'enter', 'press', 'say', 'call']),
  /** the words on the button, the key or the words to say, exactly as the company writes them */
  label: z.string().min(1).max(60).nullable().default(null),
  /** what to choose or enter, in our words, when it differs per customer: "The flight you want to change" */
  what: descriptor(70).nullable().default(null),
  /** where to look, only when the source says so: "Top right corner" */
  where: descriptor(50).nullable().default(null),
}).refine((t) => t.label || t.what || ['open', 'sign_in'].includes(t.do), 'name what to tap, choose, enter, press or say');

/** One way through a request, tap by tap, from the company's own instructions. */
export const TapPath = z.object({
  on: z.enum(['web', 'app', 'phone', 'chat', 'email']),
  /** who or what it is for, when not for everyone: "Fios", "iPhone" */
  about: descriptor(40).nullable().default(null),
  /** where the customer starts, for an email the address: "mailto:help@example.com" */
  url: z.string().url().nullable().default(null),
  steps: z.array(Tap).min(1).max(10),
  /** what shows that it worked, when the source says: "A confirmation email" */
  ends: descriptor(70).nullable().default(null),
  /** false: the published steps stop before the request is done, and the guide says so */
  complete: z.boolean(),
  sources: sourceRefs,
});

/** How a customer gets one kind of complex request done. */
export const Task = z.object({
  task: z.enum(['refund', 'change', 'cancel', 'dispute', 'complaint', 'claim', 'close_account']),
  /** Plain label, e.g. "Refund a ticket", "Dispute a card charge" */
  label: z.string(),
  /**
   * - online:      can be completed start to finish on the web or in the app
   * - contact:     needs a call, chat or visit; no self-serve path
   * - mixed:       starts online but some cases need an agent
   * - unknown:     no source says
   */
  path: z.enum(['online', 'contact', 'mixed', 'unknown']),
  url: z.string().url().nullable().default(null),
  /** One or two sentences of sourced policy fact: deadlines, fees, stated processing time. Kept as the record; not shown. */
  note: z.string().nullable().default(null),
  /** The same facts as label and value, in the order a customer needs them. This is what the site shows. */
  specs: z.array(z.object({ label: descriptor(48), value: descriptor(90) })).default([]),
  /** The request tap by tap. Empty: the company publishes no steps, or we haven't found them. */
  paths: z.array(TapPath).default([]),
  sources: sourceRefs,
});

export const AutomationStatement = z.object({
  /** YYYY-MM or YYYY-MM-DD of the statement */
  date: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/),
  /** Neutral paraphrase, max ~40 words, of what the company or a named executive said or shipped */
  text: z.string().max(400),
  sources: sourceRefs,
});

export const Benchmark = z.object({
  /** e.g. "ACSI" */
  name: z.string(),
  /** e.g. "ACSI Airlines 2026" */
  label: z.string(),
  value: z.number(),
  scale: z.number(),
  /** Industry average on the same scale, if the publisher gives it */
  industryAverage: z.number().nullable().default(null),
  year: z.number().int(),
  sources: sourceRefs,
});

export const Industry = z.enum(['airline', 'telecom', 'banking', 'retail-tech', 'insurance', 'utilities', 'travel']);

export const CompanyFile = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  /** Full public name, e.g. "Delta Air Lines" */
  name: z.string(),
  /** Everyday name, e.g. "Delta" */
  shortName: z.string(),
  industry: Industry,
  domain: z.string(),
  hq: z.string(),
  /** Pages the crawler should fetch: contact page, help-center home, phone-number list */
  seeds: z.array(z.string().url()).min(1),
  /** Identifiers in official datasets */
  datasets: z.object({
    /** Exact company name as it appears in the CFPB complaint database, if covered */
    cfpbCompany: z.string().nullable().default(null),
    /** Marketing-carrier name used in the DOT Air Travel Consumer Report, if an airline */
    dotCarrier: z.string().nullable().default(null),
  }),
  /** Two neutral sentences on how this company's support is set up */
  summary: z.string().max(400),
  /**
   * Set only when the company's own support pages could not be read, so the file rests on
   * second-hand sources. Shown on the page, and a missing route then counts as
   * "not confirmed" instead of "not found".
   */
  coverageNote: z.string().max(300).nullable().default(null),
  checkedAt: isoDate,
  phones: z.array(PhoneLine),
  chat: Chat,
  channels: z.array(Channel),
  tasks: z.array(Task),
  automation: z.object({
    /** One or two neutral sentences on where automation sits in this company's support */
    summary: z.string().max(400),
    statements: z.array(AutomationStatement),
  }),
  benchmarks: z.array(Benchmark).default([]),
  sources: z.record(z.string().regex(/^s\d+$/), Source),
});
export type CompanyFile = z.infer<typeof CompanyFile>;
export type Hours = z.infer<typeof Hours>;
export type PhoneLine = z.infer<typeof PhoneLine>;
export type FrontDoor = z.infer<typeof FrontDoor>;

/* ---------- crawler output ---------- */

export const ObservedPage = z.object({
  url: z.string().url(),
  finalUrl: z.string().nullable(),
  fetchedAt: z.string(),
  status: z.number().nullable(),
  /** ok | blocked (bot wall, 401/403/429) | disallowed (robots.txt) | error */
  outcome: z.enum(['ok', 'blocked', 'disallowed', 'error']),
  via: z.enum(['http', 'browser']),
  title: z.string().nullable(),
  contentHash: z.string().nullable(),
  phones: z.array(z.object({
    number: z.string(),
    display: z.string(),
    via: z.enum(['tel-link', 'text', 'json-ld']),
    context: z.string(),
  })),
  hoursMentions: z.array(z.string()),
  emails: z.array(z.string()).default([]),
  /** Handles as "site/name", e.g. "x.com/DeltaAssist" */
  socials: z.array(z.string()).default([]),
  /** Short codes the page says to text */
  textCodes: z.array(z.string()).default([]),
  /** Links that look like a way to do a task yourself */
  taskLinks: z.array(z.object({ task: z.string(), label: z.string(), url: z.string() })).default([]),
  /** Sentences that describe a phone menu or chat choice, e.g. "Press 0" */
  options: z.array(z.string()).default([]),
  chatVendors: z.array(z.object({ vendor: z.string(), evidence: z.string() })),
  signals: z.object({
    liveChat: z.boolean(),
    virtualAssistant: z.boolean(),
    callback: z.boolean(),
    textSupport: z.boolean(),
    tty: z.boolean(),
    community: z.boolean(),
  }),
  note: z.string().nullable(),
});

export const ObservedFile = z.object({
  slug: z.string(),
  runAt: z.string(),
  pages: z.array(ObservedPage),
});
export type ObservedFile = z.infer<typeof ObservedFile>;
export type ObservedPage = z.infer<typeof ObservedPage>;

/* ---------- official datasets ---------- */

export const PublicRecord = z.object({
  slug: z.string(),
  fetchedAt: z.string(),
  cfpb: z.object({
    company: z.string(),
    windowStart: isoDate,
    windowEnd: isoDate,
    complaints: z.number().int(),
    /** share of complaints the company answered within the CFPB's 15-day window */
    timelyRate: z.number().nullable(),
    /** share closed with monetary or non-monetary relief */
    reliefRate: z.number().nullable(),
    monetaryReliefRate: z.number().nullable(),
    responses: z.array(z.object({ label: z.string(), count: z.number().int() })),
    topProducts: z.array(z.object({ label: z.string(), count: z.number().int() })),
    topIssues: z.array(z.object({ label: z.string(), count: z.number().int() })),
    url: z.string().url(),
  }).nullable(),
  dot: z.object({
    carrier: z.string(),
    period: z.string(),
    complaints: z.number().int().nullable(),
    complaintsPer100k: z.number().nullable(),
    refundComplaints: z.number().int().nullable(),
    rank: z.string().nullable(),
    note: z.string().nullable(),
    url: z.string().url(),
    checkedAt: isoDate,
  }).nullable(),
});
export type PublicRecord = z.infer<typeof PublicRecord>;

/* ---------- consumer reports ---------- */

/**
 * The rating dimensions, in display order. Each is a whole number from 1 (poor) to 5 (excellent).
 * `people` is null when the reporter never dealt with a person, `automation` when no automation was involved.
 */
export const RATING_DIMENSIONS = [
  { id: 'overall', label: 'Overall', ask: 'The whole experience, start to finish' },
  { id: 'access', label: 'Getting through', ask: 'Reaching the right place or person' },
  { id: 'speed', label: 'Speed', ask: 'Time from first contact to an answer' },
  { id: 'resolution', label: 'Result', ask: 'How well the result matched what you asked for' },
  { id: 'people', label: 'Agents', ask: 'The people you dealt with' },
  { id: 'automation', label: 'Automation', ask: 'The menu, bot or assistant' },
] as const;
export type RatingDimension = (typeof RATING_DIMENSIONS)[number]['id'];

const rating = z.number().int().min(1).max(5);
export const Ratings = z.object({
  overall: rating,
  access: rating,
  speed: rating,
  resolution: rating,
  people: rating.nullable(),
  automation: rating.nullable(),
});
export type Ratings = z.infer<typeof Ratings>;

/**
 * Ways through to a person, asked when a report says one was reached. Defined once and read by the
 * report form, the issue ingester and the guides, which tally them per company.
 */
export const REACHED_BY = [
  { id: 'answered', label: 'A person answered', ask: 'No menu or bot first' },
  { id: 'asked', label: 'Asked for a person', ask: 'Said or typed "agent"' },
  { id: 'key', label: 'Pressed a key', ask: '0 or a menu option' },
  { id: 'callback', label: 'Asked for a call back', ask: 'They called me' },
  { id: 'handed', label: 'Was handed over', ask: 'The menu or bot passed me on' },
  { id: 'other', label: 'Another way', ask: 'Something else' },
] as const;
export type ReachedBy = (typeof REACHED_BY)[number]['id'];

export const Report = z.object({
  id: z.string(),
  /** true = synthetic sample, generated by pipeline/make-sample-reports.ts */
  sample: z.boolean(),
  date: isoDate,
  /** the day the report came in; decides how much one day can weigh. Falls back to `date`. */
  receivedOn: isoDate.optional(),
  request: z.enum(['refund', 'change', 'cancel', 'dispute', 'billing', 'technical', 'other']),
  channel: z.enum(['phone', 'chat', 'app', 'sms', 'social', 'email', 'in_person']),
  /** 0 = handled entirely by people, 100 = handled entirely by automation */
  aiShare: z.number().min(0).max(100),
  reachedHuman: z.boolean(),
  /** minutes from first contact to talking with a person; null if never reached one */
  minutesToHuman: z.number().nullable(),
  /** how they got through to a person; null if they never reached one, or did not say */
  reachedBy: z.enum(REACHED_BY.map((way) => way.id) as [ReachedBy, ...ReachedBy[]]).nullable().default(null),
  outcome: z.enum(['resolved', 'partial', 'unresolved']),
  /** contacts needed before the outcome */
  contacts: z.number().int().min(1),
  /** the customer's local hour when the contact began, 0 to 23 */
  contactedHour: z.number().int().min(0).max(23).nullable().optional(),
  /** the customer's own time over all contacts */
  totalMinutes: z.number().int().min(0).nullable().optional(),
  /** fees paid to get it done, in US dollars */
  costUsd: z.number().min(0).nullable().optional(),
  ratings: Ratings,
  text: z.string().max(600).nullable(),
  /** GitHub issue URL for real reports */
  origin: z.string().url().nullable(),
});
export const ReportsFile = z.object({ slug: z.string(), reports: z.array(Report) });
export type Report = z.infer<typeof Report>;
export type ReportsFile = z.infer<typeof ReportsFile>;

/* ---------- daily snapshots ---------- */

/** One company on one day. Report figures cover the 30 days ending that day and are null below 3 values. */
export const Snapshot = z.object({
  day: isoDate,
  scoringVersion: z.number().int(),
  availability: z.number().min(0).max(100),
  /** 0 = an agent answers first, 100 = an AI does */
  automationFirst: z.number().min(0).max(100).nullable(),
  staffedHours: z.number().min(0).max(168).nullable(),
  reports: z.number().int().min(0),
  waitMinutes: z.number().nullable(),
  quality: z.number().nullable(),
  /** share of the contact handled by agents, 0 to 100 */
  agentShare: z.number().nullable(),
  /** share of reports that reached an agent, 0 to 100 */
  agentRate: z.number().nullable(),
  resolvedRate: z.number().nullable(),
  /** -100 to 100. Days before 2026-12-27 have none */
  nps: z.number().min(-100).max(100).nullable().optional(),
});
export const SnapshotsFile = z.object({ slug: z.string(), snapshots: z.array(Snapshot) });
export type Snapshot = z.infer<typeof Snapshot>;
export type SnapshotsFile = z.infer<typeof SnapshotsFile>;
