/**
 * The only way a report gets into the database.
 *
 *   1. the request must come from the site
 *   2. Cloudflare Turnstile must confirm the bot test
 *   3. the email address becomes a keyed hash; the address itself is used once, to send the link, and not stored
 *   4. receive_report() checks the fields and limits and stores the report as unconfirmed
 *   5. the sender gets a link; the report counts only after it is opened and confirmed
 *
 * Settings (supabase/functions/.env locally, `supabase secrets set` when hosted). A missing one stops intake.
 *   SITE_URLS             full site addresses, comma-separated, e.g. https://example.org/onhold/
 *   TURNSTILE_SECRET_KEY  from the Turnstile dashboard
 *   EMAIL_HASH_KEY        long random text; changing it forgets who has already reported
 *   MAIL_FROM             sender address
 *   RESEND_API_KEY        sends through Resend; or MAILPIT_URL, the local test mailbox
 *
 * disposable-domains.json: github.com/disposable-email-domains/disposable-email-domains (CC0).
 */
import disposableDomains from './disposable-domains.json' with { type: 'json' };

const setting = (name: string) => Deno.env.get(name) ?? '';
const required = (name: string) => {
  const value = setting(name);
  if (!value) throw new Error(`Setting missing: ${name}`);
  return value;
};
const DISPOSABLE = new Set(disposableDomains as string[]);
const encoder = new TextEncoder();
const hex = (bytes: ArrayBuffer | Uint8Array) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Forwarding services: one person can make many addresses. Honest people use them too, so they are flagged and not refused. */
const ALIAS_DOMAINS = new Set([
  'duck.com', 'mozmail.com', 'privaterelay.appleid.com', 'simplelogin.com', 'simplelogin.co', 'simplelogin.fr', 'aleeas.com', 'slmail.me',
  'passmail.net', 'passmail.com', 'passinbox.com', 'anonaddy.me', 'anonaddy.com', 'addy.io',
]);

/** One mailbox, one spelling: no +tags, and the variations that Gmail, Proton and Fastmail deliver to the same inbox. */
function normalize(email: string): string {
  const [name, domain] = email.toLowerCase().split('@');
  const base = name.split('+')[0];
  if (domain === 'gmail.com' || domain === 'googlemail.com') return `${base.replaceAll('.', '')}@gmail.com`;
  if (['proton.me', 'protonmail.com', 'pm.me'].includes(domain)) return `${base.replace(/[._-]/g, '')}@proton.me`;
  // anything@user.fastmail.com reaches user@fastmail.com
  const fastmail = /^([^.]+)\.(fastmail\.(?:com|fm))$/.exec(domain);
  return fastmail ? `${fastmail[1]}@${fastmail[2]}` : `${base}@${domain}`;
}

/** mail.example.com matches a listed example.com. */
function isDisposable(domain: string): boolean {
  const parts = domain.split('.');
  return parts.some((_, i) => i < parts.length - 1 && DISPOSABLE.has(parts.slice(i).join('.')));
}

async function keyed(text: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(required('EMAIL_HASH_KEY')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

/** Mail providers anyone can join. Sharing one of these says nothing, so their domain is not recorded. */
const OPEN_PROVIDERS = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'ymail.com', 'rocketmail.com', 'aol.com',
  'icloud.com', 'me.com', 'mac.com', 'proton.me', 'protonmail.com', 'pm.me', 'gmx.com', 'gmx.net', 'mail.com', 'zoho.com', 'fastmail.com', 'fastmail.fm', 'hey.com',
  'comcast.net', 'verizon.net', 'att.net', 'sbcglobal.net', 'bellsouth.net', 'cox.net', 'charter.net', 'spectrum.net', 'optonline.net', 'earthlink.net',
]);

/** One home or office usually holds a whole IPv6 /64, so its addresses count as one. */
function network(address: string): string {
  if (!address.includes(':')) return address;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return mapped[1];
  const [head, tail] = address.toLowerCase().split('%')[0].split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

async function passedBotTest(token: string, local: boolean): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: required('TURNSTILE_SECRET_KEY'), response: token }),
    signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  // Cloudflare's published test keys accept everything. They must never guard a public site.
  if (result.metadata?.result_with_testing_key && !local) throw new Error('Turnstile test key on a public site');
  return result.success === true;
}

interface Stored { send: boolean; company: string; request: string; channel: string; date: string; outcome: string; rating: number }

async function sendLink(email: string, report: Stored, link: string): Promise<void> {
  const subject = 'Onhold report confirmation';
  const text = [
    `Company: ${report.company}`, `Request: ${report.request}`, `Channel: ${report.channel.replace('_', ' ')}`, `Contact date: ${report.date}`,
    `Result: ${report.outcome}`, `Overall rating: ${report.rating} / 5`, '',
    'Confirm or delete report:', link, '',
    'Link expiry: 48 hours', 'Unconfirmed report: deleted after 48 hours', 'Report by someone else: "Not my report" button',
  ].join('\n');
  const from = required('MAIL_FROM');
  const resend = setting('RESEND_API_KEY');
  const response = resend
    ? await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${resend}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: `Onhold <${from}>`, to: [email], subject, text }),
        signal: AbortSignal.timeout(10_000),
      })
    : await fetch(`${required('MAILPIT_URL')}/api/v1/send`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ From: { Email: from, Name: 'Onhold' }, To: [{ Email: email }], Subject: subject, Text: text }),
        signal: AbortSignal.timeout(10_000),
      });
  if (!response.ok) throw new Error(`Mail service answered ${response.status}`);
  await response.body?.cancel();
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin') ?? '';
  const site = setting('SITE_URLS').split(',').map((url) => url.trim()).find((url) => url && new URL(url).origin === origin);
  const headers: Record<string, string> = { 'content-type': 'application/json', vary: 'origin' };
  if (site) {
    headers['access-control-allow-origin'] = origin;
    headers['access-control-allow-headers'] = 'content-type, apikey';
    headers['access-control-allow-methods'] = 'POST';
  }
  const answer = (status: number, message: string) => new Response(JSON.stringify({ message }), { status, headers });

  if (request.method === 'OPTIONS') return new Response(null, { status: site ? 204 : 403, headers });
  if (request.method !== 'POST') return answer(405, 'Method not allowed');
  if (!site) return answer(403, 'Origin not allowed');

  try {
    // Stop before asking anyone for an email address if a setting is missing.
    for (const name of ['TURNSTILE_SECRET_KEY', 'EMAIL_HASH_KEY', 'MAIL_FROM', setting('RESEND_API_KEY') ? 'RESEND_API_KEY' : 'MAILPIT_URL']) required(name);

    // Hosted, the visitor's address comes from Cloudflare. Without it every visitor would share one limit.
    const local = ['localhost', '127.0.0.1'].includes(new URL(site).hostname);
    const address = request.headers.get('cf-connecting-ip') || (local ? request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() : '');
    if (!address) throw new Error('Visitor address missing');

    const raw = await request.text();
    if (raw.length > 12_000) return answer(400, 'Report not readable');
    let body: { report?: Record<string, unknown>; email?: unknown; token?: unknown; website?: unknown } | null;
    try { body = JSON.parse(raw); } catch { return answer(400, 'Report not readable'); }
    if (!body?.report || typeof body.report !== 'object') return answer(400, 'Report not readable');

    // Hidden form field. People leave it empty; form-filling bots do not. Look accepted, do nothing.
    if (body.website) return answer(202, 'Confirmation email sent');

    const email = typeof body.email === 'string' ? body.email.trim() : '';
    if (email.length > 254 || !/^[^\s@<>",;:\\()[\]]+@([a-z0-9-]+\.)+[a-z]{2,}$/i.test(email)) return answer(400, 'Email not valid');

    if (!(await passedBotTest(typeof body.token === 'string' ? body.token : '', local))) return answer(403, 'Bot test failed');

    const domain = normalize(email).split('@')[1];
    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    const key = required('SUPABASE_SERVICE_ROLE_KEY');
    const stored = await fetch(`${required('SUPABASE_URL')}/rest/v1/rpc/receive_report`, {
      method: 'POST',
      headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        report: body.report,
        sender: {
          person: await keyed(normalize(email)),
          address: network(address),
          token_hash: hex(await crypto.subtle.digest('SHA-256', encoder.encode(token))),
          mail_domain: domain,
          domain_key: OPEN_PROVIDERS.has(domain) || ALIAS_DOMAINS.has(domain) ? null : await keyed(`domain:${domain}`),
          disposable: isDisposable(domain),
          alias: ALIAS_DOMAINS.has(domain),
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = await stored.json();
    if (stored.status === 400 || stored.status === 429) return answer(stored.status, stored.status === 429 ? 'Report limit reached' : 'Report not accepted');
    if (!stored.ok) throw new Error(`Database answered ${stored.status}`);

    // The token sits after the #, so it is not sent to web servers or kept in their logs.
    if (result.send) await sendLink(email, result, `${site}confirm/#${token}`);
    return answer(202, 'Confirmation email sent');
  } catch (error) {
    // Never the request itself: it holds an email address.
    console.error(error instanceof Error ? error.message : 'Unknown error');
    return answer(502, 'Report not sent');
  }
});
