/**
 * Where the report form sends reports. Unset: GitHub issues, as before. Set at build time; every value here
 * ends up in the page and is meant to.
 */
const url = (import.meta.env.PUBLIC_SUPABASE_URL as string | undefined)?.replace(/\/$/, '');
const key = import.meta.env.PUBLIC_SUPABASE_KEY as string | undefined;
const siteKey = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY as string | undefined;

/** Stop the build rather than publish a secret, or a form without a working bot test. */
function check(address: string, publicKey: string) {
  let role = '';
  try { role = JSON.parse(atob(publicKey.split('.')[1])).role; } catch { /* not a token */ }
  if (publicKey.startsWith('sb_secret_') || role === 'service_role') throw new Error('PUBLIC_SUPABASE_KEY holds a secret key. Use the publishable key.');
  if (!siteKey) throw new Error('PUBLIC_TURNSTILE_SITE_KEY is missing. The report form needs its bot test.');
  const local = ['localhost', '127.0.0.1'].includes(new URL(address).hostname);
  if (!local && /^[123]x0{8}/.test(siteKey)) throw new Error('PUBLIC_TURNSTILE_SITE_KEY is a Cloudflare test key. Use a real one.');
}
if (url && key) check(url, key);

export const BACKEND = url && key && siteKey
  ? { submit: `${url}/functions/v1/submit-report`, confirm: `${url}/rest/v1/rpc/confirm_report`, decline: `${url}/rest/v1/rpc/decline_report`, key, siteKey }
  : null;
