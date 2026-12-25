/** Cloudflare Turnstile in `el`. Each token works once, so call reset() after every attempt. */
interface Turnstile { render(el: HTMLElement, options: Record<string, unknown>): string; reset(id: string): void }

export function botTest(el: HTMLElement, sitekey: string) {
  const test = { token: '', reset: () => {} };
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => {
    const { turnstile } = window as unknown as { turnstile: Turnstile };
    const id = turnstile.render(el, {
      sitekey,
      theme: 'light',
      size: el.clientWidth < 300 ? 'compact' : 'normal',
      callback: (token: string) => { test.token = token; },
      'expired-callback': () => { test.token = ''; },
      'error-callback': () => { test.token = ''; },
    });
    test.reset = () => { test.token = ''; turnstile.reset(id); };
  };
  script.onerror = () => { el.textContent = 'Bot test not loaded. Page reload required.'; };
  document.head.append(script);
  return test;
}
