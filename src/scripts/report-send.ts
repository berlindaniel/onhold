/** Sends the report, then turns the page into its receipt. */
import { REFUSED, SEND, TOTAL } from '../lib/ask.ts';
import type { BotTest } from '../lib/bot-test.ts';
import type { Answers } from './report-answers.ts';
import type { Saved } from './report-saved.ts';
import { keep, recall } from './kept.ts';
import { calm } from './report-steps.ts';
import { sharePicture } from './share-picture.ts';

const number = (value: unknown) => (typeof value === 'number' ? value : null);

/** Field names match shared/report.ts. Optional ones nobody answered are null. */
export function report(answers: Answers) {
  const { read } = answers;
  return {
    company: read('company'),
    contacted_on: read('contacted_on'),
    contacted_hour: number(read('contacted_hour')),
    request: read('request'),
    channel: read('channel'),
    ai_share: read('ai_share'),
    reached_human: read('reached_human'),
    minutes_to_human: number(read('minutes_to_human')),
    reached_by: read('reached_by'),
    outcome: read('outcome'),
    contacts: read('contacts'),
    total_minutes: number(read('total_minutes')),
    cost_usd: number(read('cost_usd')),
    rating_overall: read('rating_overall'),
    rating_access: read('rating_access'),
    rating_speed: read('rating_speed'),
    rating_resolution: read('rating_resolution'),
    rating_people: read('rating_people'),
    rating_automation: read('rating_automation'),
    recommend: read('recommend'),
    comment: read('comment'),
  };
}

/** The day it was received, or what went wrong in words. */
export async function send(form: HTMLFormElement, answers: Answers, bot: BotTest, saved: Saved): Promise<{ day: string } | { problem: string }> {
  let token: string;
  try {
    token = await bot.ready();
  } catch {
    return { problem: bot.gone ? SEND.checkGone : SEND.check };
  }
  const ticked = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | null)?.checked ?? false;
  try {
    const response = await fetch(form.dataset.endpoint!, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: saved.id,
        report: report(answers),
        token,
        delete_code: saved.secret,
        seconds: Math.min(3600, Math.max(1, Math.round(saved.spent / 1000))),
        website: (form.elements.namedItem('website') as HTMLInputElement).value,
        consent: { version: Number(form.dataset.consent), publish: true, model: ticked('useModel'), commercial: ticked('useCommercial') },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) return { problem: REFUSED[response.status] ?? SEND.broke };
    return { day: ((await response.json()) as { received_on: string }).received_on };
  } catch {
    return { problem: SEND.dropped };
  } finally {
    bot.reset();
  }
}

/** Swaps the form for the receipt. The card moves into it: same thing, new place. */
export function receipt(page: HTMLElement, answers: Answers, code: string) {
  const find = <T extends HTMLElement>(name: string) => page.querySelector<T>(`[data-receipt-${name}]`)!;
  const slug = String(answers.read('company'));
  const name = answers.companyName();
  const heading = page.querySelector<HTMLElement>('h1')!;
  const swap = () => {
    for (const el of page.querySelectorAll('[data-company-name]')) el.textContent = name;
    find('code').textContent = code;
    find<HTMLAnchorElement>('link').href = `${page.dataset.home}c/${slug}/`;
    heading.textContent = page.dataset.thanks!;
    page.querySelector('[data-takes]')?.remove();
    page.querySelector('[data-card-title]')!.textContent = 'Your report';
    find('card').append(page.querySelector('[data-card]')!);
    page.querySelector<HTMLElement>('[data-working]')!.hidden = true;
    page.querySelector<HTMLElement>('[data-receipt]')!.hidden = false;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  };
  if (document.startViewTransition && !calm.matches) document.startViewTransition(swap);
  else swap();

  const copy = find<HTMLButtonElement>('copy');
  copy.addEventListener('click', async () => {
    const label = copy.querySelector('span')!;
    try {
      await navigator.clipboard.writeText(code);
      label.textContent = 'Copied';
    } catch {
      getSelection()?.selectAllChildren(find('code'));
      label.textContent = 'Selected, ready to copy';
    }
  });
  find('save').addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([`Onhold delete code for a report about ${name}\n${code}\n${page.dataset.deleteUrl}\n`], { type: 'text/plain' }));
    link.download = `onhold-delete-code-${slug}.txt`;
    link.click();
    URL.revokeObjectURL(link.href);
  });
  const sent = recall<number[]>('sent') ?? [];
  sent.push(Number(answers.read('minutes_to_human') ?? 0));
  keep('sent', sent);
  find('total').textContent = TOTAL(sent.length, sent.reduce((sum, minutes) => sum + minutes, 0));
  void sharePicture(page.querySelector('[data-picture]')!, answers);
  void standing(page, slug);
}

/** How close the company is to a score made of real reports. Shown only when the live file says so. */
async function standing(page: HTMLElement, slug: string) {
  if (!page.dataset.live) return;
  try {
    const response = await fetch(`${page.dataset.live}/v1/companies/${slug}.json`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return;
    const count = ((await response.json()) as { window?: { reports?: unknown } }).window?.reports;
    const minimum = Number(page.dataset.minimum);
    if (typeof count !== 'number' || count >= minimum) return;
    // the file is from before this report came in
    const now = count + 1;
    const el = page.querySelector<HTMLElement>('[data-receipt-standing]')!;
    el.querySelector('[data-receipt-standing-count]')!.textContent = `${now} of ${minimum}`;
    el.querySelector<HTMLElement>('.rail')!.style.setProperty('--value', String((now / minimum) * 100));
    el.hidden = false;
  } catch { /* the receipt stands without it */ }
}
