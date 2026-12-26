/** Cloudflare Turnstile in `el`. Each token works once, so call reset() after every attempt. */
interface Turnstile { render(el: HTMLElement, options: Record<string, unknown>): string; reset(id: string): void }

export interface BotTest {
  token: string;
  /** the script never came: an ad blocker, or no connection */
  gone: boolean;
  reset(): void;
  /** The token, as soon as there is one. Fails after `ms`, but never while the visitor is solving a puzzle. */
  ready(ms?: number): Promise<string>;
}
interface Options {
  /** nothing shows unless Cloudflare wants the visitor to do something */
  quiet?: boolean;
  /** the visitor has something to do before what they asked for can go on, or is done with it */
  onAsk?(asking: boolean): void;
}

/** Nothing a visitor can retry: the check has to load first. */
export const CHECK_GONE = 'The check that you’re a person didn’t load. If you use an ad blocker, turn it off here and reload the page.';

export function botTest(el: HTMLElement, sitekey: string, { quiet = false, onAsk = () => {} }: Options = {}): BotTest {
  let asking = false;
  let waiting: { resolve(token: string): void; reject(error: Error): void; timer: number }[] = [];
  const settle = (error?: Error) => {
    for (const w of waiting) {
      clearTimeout(w.timer);
      if (error) w.reject(error);
      else w.resolve(test.token);
    }
    waiting = [];
    show();
  };
  // a puzzle nobody is waiting on yet would only be in the way
  const show = () => onAsk(asking && waiting.length > 0);
  const ask = (on: boolean) => { asking = on; show(); };
  const test: BotTest = {
    token: '',
    gone: false,
    reset: () => {},
    ready: (ms = 20_000) => new Promise((resolve, reject) => {
      if (test.token) return resolve(test.token);
      if (test.gone) return reject(new Error('No bot test'));
      const entry = { resolve, reject, timer: 0 };
      const late = () => {
        if (asking) { entry.timer = window.setTimeout(late, 1000); return; }
        waiting = waiting.filter((w) => w !== entry);
        reject(new Error('Bot test took too long'));
      };
      entry.timer = window.setTimeout(late, ms);
      waiting.push(entry);
      show();
    }),
  };
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => {
    const { turnstile } = window as unknown as { turnstile: Turnstile };
    const id = turnstile.render(el, {
      sitekey,
      theme: 'light',
      // 300px is the width of the widget
      size: (quiet ? innerWidth - 16 : el.clientWidth) < 300 ? 'compact' : 'normal',
      ...(quiet && { appearance: 'interaction-only' }),
      callback: (token: string) => { test.token = token; ask(false); settle(); },
      'expired-callback': () => { test.token = ''; },
      'error-callback': () => { test.token = ''; ask(false); settle(new Error('Bot test failed')); },
      'before-interactive-callback': () => ask(true),
      'after-interactive-callback': () => ask(false),
    });
    test.reset = () => { test.token = ''; turnstile.reset(id); };
  };
  script.onerror = () => {
    test.gone = true;
    if (!quiet) el.textContent = CHECK_GONE;
    settle(new Error('No bot test'));
  };
  document.head.append(script);
  return test;
}
