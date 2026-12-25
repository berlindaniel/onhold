/**
 * Extractors: turn one fetched HTML page into the observations in ObservedPage.
 * Pure functions, no network. Each observation keeps a short context string as evidence.
 */
import * as cheerio from 'cheerio';

export interface PhoneObservation {
  number: string;
  display: string;
  via: 'tel-link' | 'text' | 'json-ld';
  context: string;
}

const KEYPAD: Record<string, string> = {
  A: '2', B: '2', C: '2', D: '3', E: '3', F: '3', G: '4', H: '4', I: '4', J: '5', K: '5', L: '5',
  M: '6', N: '6', O: '6', P: '7', Q: '7', R: '7', S: '7', T: '8', U: '8', V: '8', W: '9', X: '9', Y: '9', Z: '9',
};

/** "1-800-I-FLY-SWA" -> "+18004359792"; returns null unless it is a plausible US number. */
export function toE164(raw: string): string | null {
  const digits = raw
    .toUpperCase()
    .replace(/[A-Z]/g, (c) => KEYPAD[c] ?? '')
    .replace(/\D/g, '');
  const ten = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (ten.length !== 10) return null;
  // NANP: area code and exchange cannot start with 0 or 1
  if (/^[01]/.test(ten) || /^[01]/.test(ten.slice(3))) return null;
  return `+1${ten}`;
}

export function formatUs(e164: string): string {
  const d = e164.replace(/^\+1/, '');
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

const squeeze = (s: string) => s.replace(/\s+/g, ' ').trim();

function contextAround(text: string, index: number, length: number, pad = 70): string {
  const start = Math.max(0, index - pad);
  const end = Math.min(text.length, index + length + pad);
  return squeeze(text.slice(start, end));
}

// 800-221-1212, (800) 221-1212, 1.800.221.1212, 1-800-XFINITY, 1-800-I-FLY-SWA
const PHONE_TEXT = /(?<![\w.-])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?(?:\d{3}[\s.-]?\d{4}|[A-Z0-9]{3}[\s.-]?[A-Z0-9]{4}|[A-Z](?:[\s-]?[A-Z]{2,7}){1,3})(?![\w-])/g;

export function extractPhones($: cheerio.CheerioAPI, bodyText: string): PhoneObservation[] {
  const found = new Map<string, PhoneObservation>();
  const add = (raw: string, via: PhoneObservation['via'], context: string) => {
    const number = toE164(raw);
    if (!number) return;
    const prior = found.get(number);
    // tel: links and structured data outrank loose text matches
    const rank = { 'tel-link': 3, 'json-ld': 2, text: 1 } as const;
    if (prior && rank[prior.via] >= rank[via]) return;
    found.set(number, { number, display: formatUs(number), via, context: squeeze(context).slice(0, 220) });
  };

  $('a[href^="tel:"]').each((_, el) => {
    const href = $(el).attr('href') ?? '';
    const near = squeeze($(el).parent().text() || $(el).text());
    add(decodeURIComponent(href.replace(/^tel:/i, '')), 'tel-link', near);
  });

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const walk = (node: unknown): void => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) return node.forEach(walk);
        const obj = node as Record<string, unknown>;
        if (typeof obj.telephone === 'string') {
          add(obj.telephone, 'json-ld', `${obj['@type'] ?? 'schema.org'}: ${obj.contactType ?? obj.name ?? 'telephone'}`);
        }
        Object.values(obj).forEach(walk);
      };
      walk(JSON.parse($(el).text()));
    } catch {
      /* malformed JSON-LD is common; ignore */
    }
  });

  for (const m of bodyText.matchAll(PHONE_TEXT)) {
    add(m[0], 'text', contextAround(bodyText, m.index ?? 0, m[0].length));
  }
  return [...found.values()];
}

const HOURS_PATTERNS = [
  /\b24\s?\/\s?7\b/i,
  /\b24 hours a day\b/i,
  /\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?\s*(?:-|–|—|to|through|thru)\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?[^.\n]{0,60}?\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)/i,
  /\b(?:daily|every day|7 days a week)[^.\n]{0,40}?\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)/i,
  /\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\s*(?:-|–|—|to)\s*\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\s*(?:ET|CT|MT|PT|EST|CST|MST|PST|local time|Eastern|Central|Mountain|Pacific)?/i,
];

/** Sentences that look like opening hours. Evidence for a reviewer, not parsed into spans. */
export function extractHoursMentions(bodyText: string): string[] {
  const out = new Set<string>();
  for (const chunk of bodyText.split(/(?<=[.!?])\s+|\n+/)) {
    const s = squeeze(chunk);
    if (s.length < 6 || s.length > 240) continue;
    if (HOURS_PATTERNS.some((re) => re.test(s))) out.add(s);
    if (out.size >= 12) break;
  }
  return [...out];
}

/**
 * Chat and contact-centre technology fingerprints, matched against the raw HTML
 * (script URLs, inline config) and, in browser mode, against requested hosts.
 */
export const CHAT_VENDORS: { vendor: string; patterns: RegExp[] }[] = [
  { vendor: 'Salesforce (Embedded Service / Agentforce)', patterns: [/embeddedservice/i, /salesforceliveagent\.com/i, /service\.force\.com\/embeddedservice/i, /salesforce-scrt\.com/i] },
  { vendor: 'LivePerson', patterns: [/lpcdn\.lpsnmedia\.net/i, /liveperson\.net/i, /lptag/i] },
  { vendor: 'Genesys', patterns: [/genesys\.cloud/i, /mypurecloud\.com/i, /apps\.mypurecloud/i, /genesys-webmessaging/i] },
  { vendor: 'Zendesk', patterns: [/static\.zdassets\.com/i, /zopim/i, /zendesk\.com\/embeddable/i] },
  { vendor: 'Intercom', patterns: [/widget\.intercom\.io/i, /js\.intercomcdn\.com/i] },
  { vendor: 'Ada', patterns: [/static\.ada\.support/i, /\.ada\.support\//i] },
  { vendor: 'Nuance (Microsoft)', patterns: [/nuance\.com/i, /touchcommerce\.com/i, /inq\.com\/chatskins/i] },
  { vendor: '[24]7.ai', patterns: [/247-inc\.net/i, /247ai\.com/i, /\b247\.ai\b/i] },
  { vendor: 'Sprinklr', patterns: [/sprinklr\.com/i, /sprinklr-live-chat/i] },
  { vendor: 'Khoros', patterns: [/khoros\.com/i, /lithium\.com/i] },
  { vendor: 'Kore.ai', patterns: [/kore\.ai/i, /kore\.com\/sdk/i] },
  { vendor: 'ASAPP', patterns: [/asapp\.com/i, /sdk\.asapp/i] },
  { vendor: 'Amazon Connect', patterns: [/amazon-connect-chat/i, /connect\.customer\.pstn/i, /\.my\.connect\.aws/i] },
  { vendor: 'Google Dialogflow / CCAI', patterns: [/dialogflow/i, /df-messenger/i] },
  { vendor: 'IBM watsonx Assistant', patterns: [/web-chat\.global\.assistant\.watson/i, /watsonAssistantChatOptions/i] },
  { vendor: 'Oracle Digital Assistant', patterns: [/oda-sdk/i, /oraclecloud\.com\/chat/i] },
  { vendor: 'NICE CXone', patterns: [/nice-incontact\.com/i, /niceincontact\.com/i, /cxone/i, /brandembassy\.com/i] },
  { vendor: 'Drift', patterns: [/js\.driftt\.com/i, /drift\.com\/core/i] },
  { vendor: 'Twilio Flex', patterns: [/flex\.twilio\.com/i, /twilio-flex-webchat/i] },
  { vendor: 'Verint', patterns: [/verint/i, /conversocial/i] },
  { vendor: 'Glia', patterns: [/api\.glia\.com/i, /salemove\.com/i] },
  { vendor: 'Freshchat', patterns: [/wchat\.freshchat\.com/i, /freshchat/i] },
  { vendor: 'Gladly', patterns: [/gladly\.com/i, /cdn\.gladly/i] },
  { vendor: 'Sierra', patterns: [/sierra\.chat/i, /sierra\.ai/i] },
  { vendor: 'Decagon', patterns: [/decagon\.ai/i] },
  { vendor: 'Forethought', patterns: [/forethought\.ai/i, /solve-widget\.forethought/i] },
];

export function detectChatVendors(haystack: string): { vendor: string; evidence: string }[] {
  const hits: { vendor: string; evidence: string }[] = [];
  for (const { vendor, patterns } of CHAT_VENDORS) {
    for (const re of patterns) {
      const m = re.exec(haystack);
      if (m) {
        hits.push({ vendor, evidence: contextAround(haystack, m.index, m[0].length, 40).slice(0, 160) });
        break;
      }
    }
  }
  return hits;
}

export function detectSignals(bodyText: string) {
  const has = (re: RegExp) => re.test(bodyText);
  return {
    liveChat: has(/\b(live chat|chat with (?:us|an? (?:agent|specialist|representative|expert))|chat now|start (?:a )?chat|message us)\b/i),
    virtualAssistant: has(/\b(virtual assistant|virtual agent|digital assistant|chatbot|ai assistant|ai[- ]powered assistant|automated assistant)\b/i),
    callback: has(/\b(call ?back|call you back|schedule a call|request a call|have us call you)\b/i),
    textSupport: has(/\b(text us|text (?:message )?support|message us on|imessage|whatsapp|sms)\b/i),
    tty: has(/\b(TTY|TDD|relay service|711|ASL|sign language|hearing impaired|deaf)\b/),
    community: has(/\b(community forum|community|ask the community|forums?)\b/i),
  };
}

const BOT_WALL = [
  /access denied/i,
  /pardon our interruption/i,
  /just a moment\.\.\./i,
  /attention required/i,
  /are you a (?:human|robot)/i,
  /(?:verify|confirm) you are (?:a )?human/i,
  /request unsuccessful\. incapsula/i,
  /enable javascript and cookies to continue/i,
  /px-captcha/i,
  /unusual (?:traffic|activity)/i,
];

/** A 200 that is really a challenge page. Only short pages qualify, so real pages that mention CAPTCHAs pass. */
export function looksLikeBotWall(html: string, bodyText: string): boolean {
  if (bodyText.length > 2500) return false;
  return BOT_WALL.some((re) => re.test(html));
}

/** Elements a reader sees as separate pieces. Rendered pages often have no whitespace between them in the HTML. */
const BLOCKS = 'address, article, br, button, dd, div, dt, footer, h1, h2, h3, h4, h5, h6, header, label, li, option, p, section, td, th, tr';

export function pageText($: cheerio.CheerioAPI): string {
  const clone = cheerio.load($.html());
  clone('script, style, noscript, svg, template, iframe').remove();
  clone(BLOCKS).before('\n').after('\n');
  return clone('body').text().replace(/[ \t\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}

export function extractEmails($: cheerio.CheerioAPI, bodyText: string): string[] {
  const found = new Set<string>();
  const add = (raw: string) => {
    const email = raw.trim().toLowerCase().replace(/\.$/, '');
    if (/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email)) found.add(email);
  };
  $('a[href^="mailto:"]').each((_, el) => add(($(el).attr('href') ?? '').slice(7).split('?')[0]));
  for (const m of bodyText.matchAll(/[\w.%+-]+@[\w-]+(?:\.[\w-]+)+/g)) add(m[0]);
  return [...found].sort().slice(0, 10);
}

const SOCIAL_HOSTS: Record<string, string> = {
  'x.com': 'x.com', 'twitter.com': 'x.com', 'facebook.com': 'facebook.com', 'm.me': 'm.me', 'instagram.com': 'instagram.com', 'wa.me': 'wa.me',
};
const NOT_A_HANDLE = /^(share|sharer|sharer\.php|intent|home|search|hashtag|dialog|plugins|tr|p)$/i;

export function extractSocials($: cheerio.CheerioAPI): string[] {
  const found = new Set<string>();
  $('a[href*="//"]').each((_, el) => {
    try {
      const url = new URL($(el).attr('href') ?? '', 'https://invalid.example');
      const site = SOCIAL_HOSTS[url.hostname.replace(/^www\./, '')];
      const handle = url.pathname.split('/')[1];
      if (site && handle && !NOT_A_HANDLE.test(handle)) found.add(`${site}/${handle}`);
    } catch {
      /* not a link */
    }
  });
  return [...found].sort().slice(0, 10);
}

export function extractTextCodes(bodyText: string): string[] {
  const found = new Set<string>();
  for (const m of bodyText.matchAll(/\btext\b[^.\n]{0,40}?\b(?:to|at)\s+(\d{5,6})\b/gi)) found.add(m[1]);
  return [...found].sort();
}

const TASK_WORDS: [string, RegExp][] = [
  ['refund', /\brefunds?\b/i],
  ['change', /\b(change|modify|reschedule)\b.{0,30}\b(flight|trip|booking|reservation|order|plan|appointment)\b/i],
  ['cancel', /\bcancel(?:lation)?\b/i],
  ['dispute', /\bdispute\b/i],
  ['complaint', /\b(complaint|complain)\b/i],
  ['claim', /\b(file|make|start|submit|track)\b.{0,30}\bclaim\b/i],
  ['close_account', /\b(close|delete)\b.{0,15}\baccount\b/i],
];

export function extractTaskLinks($: cheerio.CheerioAPI, pageUrl: string): { task: string; label: string; url: string }[] {
  const found = new Map<string, { task: string; label: string; url: string }>();
  $('a[href]').each((_, el) => {
    const label = squeeze($(el).text()).slice(0, 80);
    const task = TASK_WORDS.find(([, re]) => re.test(label))?.[0];
    if (!task) return;
    try {
      const url = new URL($(el).attr('href') ?? '', pageUrl);
      if (!/^https?:$/.test(url.protocol)) return;
      url.hash = '';
      found.set(`${task} ${url.href}`, { task, label, url: url.href });
    } catch {
      /* not a link */
    }
  });
  return [...found.values()].slice(0, 20);
}

const OPTION = /\bpress\s+(?:\d|zero|star|pound)\b|\b(?:say|type|reply(?: with)?)\s+["“'‘][^"”'’]{1,30}["”'’]|\b(?:phone|voice) menu\b/i;

/** Sentences that tell a caller or chatter which choice to make. */
export function extractOptions(bodyText: string): string[] {
  const out = new Set<string>();
  for (const chunk of bodyText.split(/(?<=[.!?])\s+|\n+/)) {
    const s = squeeze(chunk);
    if (s.length >= 6 && s.length <= 240 && OPTION.test(s)) out.add(s);
    if (out.size >= 10) break;
  }
  return [...out];
}
