/**
 * Where the report form sends reports. Unset: GitHub issues, as before. Set at build time; every value here
 * ends up in the page and is meant to.
 */
const siteKey = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined;
const intake = (import.meta.env.PUBLIC_INTAKE_URL as string | undefined)?.replace(/\/$/, '');

/** Stop the build rather than publish a form without a working bot test. */
if (siteKey && !intake) throw new Error('PUBLIC_INTAKE_URL is missing. The report form has nowhere to send.');
if (intake) {
  if (!siteKey) throw new Error('PUBLIC_TURNSTILE_SITE_KEY is missing. The report form needs its bot test.');
  const local = ['localhost', '127.0.0.1'].includes(new URL(intake).hostname);
  if (!local && /^[123]x0{8}/.test(siteKey)) throw new Error('PUBLIC_TURNSTILE_SITE_KEY is a Cloudflare test key. Use a real one.');
}
/** Telling the story out loud. Its own switch: the Worker needs a model key first, and the site deploys by itself. */
const dictation = import.meta.env.PUBLIC_DICTATION === 'on';
export const BACKEND = siteKey && intake
  ? { submit: `${intake}/v1/reports`, remove: `${intake}/v1/deletions`, vote: `${intake}/v1/votes`, request: `${intake}/v1/requests`, draft: dictation ? `${intake}/v1/drafts` : null, siteKey }
  : null;

/**
 * Whether the form asks for AI training and sale of single reports. Off until the wording has had a legal review; every
 * report then says no to both. Raise CONSENT_VERSION if the review changes the wording.
 */
export const ASKS_DATA_USE: boolean = false;

/** Where the jobs Worker serves figures that are newer than the last build. */
export const LIVE_URL = (import.meta.env.PUBLIC_LIVE_URL as string | undefined)?.replace(/\/$/, '') ?? null;
