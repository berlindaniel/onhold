/**
 * A told story, turned into a report the visitor checks. The Worker proposes answers with the words they rest on
 * (shared/draft.ts). What was said outright is filled in. What was worked out is only shown, and stays open until the
 * visitor taps it. So does the wait, because "fifteen" and "fifty" sound alike and the Speed score rests on it.
 */
import { BAR, HEARD, SHORT, STARS, UNREAD, UNREAD_OTHER, dayWords, shareWords, waitWords } from '../lib/ask.ts';
import type { Field, RatingField } from '../lib/ask.ts';
import type { Draft } from '../../shared/draft.ts';
import { localDay, needed, type Answers, type Value } from './report-answers.ts';
import type { Steps } from './report-steps.ts';

export type { Draft };

/** The draft, or what went wrong in words. `off`: no use trying again on this visit. */
export async function askForDraft(endpoint: string, story: string, token: string): Promise<{ draft: Draft } | { problem: string; off: boolean }> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ story, today: localDay(), token }),
      signal: AbortSignal.timeout(35_000),
    });
    if (!response.ok) return { problem: UNREAD[response.status] ?? UNREAD_OTHER, off: response.status === 503 };
    return { draft: ((await response.json()) as { draft: Draft }).draft };
  } catch {
    return { problem: UNREAD_OTHER, off: false };
  }
}

const FILLER = /^(?:u+m+|u+h+|e+r+m*|h+m+)$/i;
const CONTEXT = 5;
const plain = (word: string) => word.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']+/gu, '').replace(/^'+|'+$/g, '');
/** The quote where it stands in the story, with a few words either side, so that a "not" cut off its front shows. */
export function inContext(story: string, said: string): { before: string; said: string; after: string } {
  const told = story.split(/\s+/).filter((word) => plain(word) && !FILLER.test(plain(word)));
  const quote = said.split(/\s+/).map(plain).filter(Boolean);
  const at = told.findIndex((_, i) => quote.length > 0 && quote.every((word, k) => plain(told[i + k] ?? '') === word));
  if (at < 0) return { before: '', said, after: '' };
  const end = at + quote.length;
  const from = Math.max(0, at - CONTEXT);
  const to = Math.min(told.length, end + CONTEXT);
  return {
    before: `${from ? '…' : ''}${told.slice(from, at).join(' ')}`,
    said: told.slice(at, end).join(' '),
    after: `${told.slice(end, to).join(' ')}${to < told.length ? '…' : ''}`,
  };
}

/** A value the way the button beside it says it. */
function words(field: Field, value: Value, answers: Answers): string {
  const n = Number(value);
  if (field.startsWith('rating_')) return `${STARS[field as RatingField].words[n - 1].toLowerCase()} (${n} of 5)`;
  switch (field) {
    case 'minutes_to_human': return waitWords(n).toLowerCase();
    case 'ai_share': return shareWords(n).replace(/^[AN]/, (c) => c.toLowerCase());
    case 'contacted_on': return dayWords(String(value));
    case 'reached_human': return value ? 'I got a person' : 'I never got a person';
    case 'contacted_hour': return `around ${n % 12 || 12} ${n < 12 ? 'am' : 'pm'}`;
    case 'total_minutes': return waitWords(n).toLowerCase();
    case 'cost_usd': return `$${n}`;
    case 'contacts': return n === 1 ? 'once' : `${n} times`;
    case 'company': return answers.nameOf(String(value));
    default: return answers.labelOf(field, String(value)).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
  }
}

export function review(form: HTMLFormElement, answers: Answers, steps: Steps) {
  const bar = form.querySelector<HTMLElement>('[data-bar]')!;
  const barText = bar.querySelector<HTMLElement>('[data-bar-text]')!;
  const next = bar.querySelector<HTMLButtonElement>('[data-bar-next]')!;
  const send = bar.querySelector<HTMLButtonElement>('[data-bar-send]')!;
  const names = form.querySelector<HTMLElement>('[data-names]')!;
  const listed = form.querySelector<HTMLElement>('[data-not-listed]')!;
  const comment = form.querySelector<HTMLTextAreaElement>('textarea[name="comment"]')!;
  let draft: Draft | null = null;
  let story = '';
  const saidOf = (field: Field) => draft?.answers.find((answer) => answer.field === field);

  function mark(field: Field) {
    const value = answers.pending.get(field);
    const ask = answers.asks.get(field)!;
    ask.toggleAttribute('data-pending', value !== undefined);
    for (const el of ask.querySelectorAll('[data-ours]')) el.removeAttribute('data-ours');
    if (value === undefined || field === 'comment') return;
    if (field === 'ai_share') {
      const slider = ask.querySelector<HTMLInputElement>('input[type="range"]')!;
      slider.value = String(value);
      slider.setAttribute('data-ours', '');
      slider.style.setProperty('--value', String(value));
      return;
    }
    const day = value === localDay() ? 'today' : value === localDay(1) ? 'yesterday' : 'other';
    const name = field === 'contacted_on' ? day : field === 'reached_human' ? (value ? 'yes' : 'no') : field === 'contacts' && Number(value) > 4 ? 'more' : String(value);
    ask.querySelector(`input[type="radio"][value="${CSS.escape(name)}"]`)?.setAttribute('data-ours', '');
  }

  function note(field: Field) {
    const el = answers.asks.get(field)!.querySelector<HTMLElement>('[data-heard]');
    if (!el) return;
    const text = el.querySelector<HTMLElement>('[data-heard-text]')!;
    const yes = el.querySelector<HTMLButtonElement>('[data-accept]')!;
    const answer = saidOf(field);
    const waits = answers.pending.has(field);
    yes.hidden = !waits;
    if (!answer) {
      // an answer given by hand needs no remark
      el.hidden = !needed(field) || answers.read(field) !== null || (field === 'company' && !!draft?.notListed);
      text.textContent = HEARD.blank;
      return;
    }
    el.hidden = false;
    const quote = inContext(story, answer.said);
    const strong = document.createElement('strong');
    strong.textContent = quote.said;
    text.replaceChildren(
      `${answer.guess ? HEARD.guess : HEARD.said} “${quote.before}${quote.before && ' '}`, strong, `${quote.after && ' '}${quote.after}”`,
      ...(field === 'contacted_on' ? [` That’s ${dayWords(String(answer.value))}.`] : []),
      ...(waits && !needed(field) ? [` ${HEARD.optional}`] : []),
    );
    if (waits) yes.textContent = HEARD.yes(words(field, answer.value, answers));
  }

  function nameChecks() {
    const found = (draft?.names ?? []).filter((name) => new RegExp(`(?<![\\p{L}])${name}(?![\\p{L}])`, 'u').test(comment.value));
    names.hidden = !found.length || (answers.read('comment') === null && !answers.pending.has('comment'));
    names.querySelector('[data-names-text]')!.textContent = found.length > 1 ? HEARD.names(new Intl.ListFormat('en-US').format(found.map((name) => `“${name}”`))) : HEARD.name(found[0] ?? '');
    names.querySelector('[data-names-list]')!.replaceChildren(...found.map((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn--quiet btn--small';
      button.textContent = HEARD.takeOut(name);
      button.addEventListener('click', () => {
        comment.value = comment.value.replace(new RegExp(`(?<![\\p{L}])${name}(?![\\p{L}])`, 'gu'), '[name]');
        answers.changed('comment');
        comment.focus({ preventScroll: true });
      });
      return button;
    }));
  }

  const left = () => answers.fields.filter(answers.open);
  function refresh() {
    if (!draft) return;
    for (const field of answers.fields) { mark(field); note(field); }
    const { post, undecided } = answers.comment.get();
    form.querySelector<HTMLElement>('[data-post]')!.hidden = !undecided && post === null;
    nameChecks();
    listed.hidden = !draft.notListed || answers.read('company') !== null;
    const open = left();
    barText.textContent = open.length ? BAR.left(open.map((field) => SHORT[field])) : BAR.done;
    next.hidden = !open.length;
    send.hidden = open.length > 0;
  }
  answers.onChange(refresh);

  for (const [field, ask] of answers.asks) {
    ask.querySelector('[data-accept]')?.addEventListener('click', () => {
      answers.accept(field);
      answers.focus(field);
    });
  }
  next.addEventListener('click', () => {
    const field = left()[0];
    if (!field) return;
    steps.goTo(field);
    const wrong = answers.problem(field);
    if (wrong) barText.textContent = wrong;
  });

  return {
    get draft() { return draft; },
    left,
    /** Lays a draft over the form. What the visitor answered by hand stays, unless this story says otherwise. */
    apply(fresh: Draft, told: string) {
      for (const { field, value } of draft?.answers ?? []) if (answers.expected(field) === value) answers.set(field, null);
      // An undecided or untouched comment goes with the story it came from. One they wrote themselves stays.
      const before = answers.comment.get();
      if (before.undecided || before.text === draft?.comment) answers.set('comment', null);
      draft = fresh;
      story = told;
      for (const { field, value, guess } of fresh.answers) {
        if (guess || field === 'minutes_to_human') answers.suggest(field, value);
        else answers.set(field, value);
      }
      if (fresh.comment && !answers.comment.get().text.trim()) answers.suggest('comment', fresh.comment);
      const extras = fresh.answers.some(({ field }) => field === 'contacted_hour' || field === 'total_minutes' || field === 'cost_usd');
      if (extras) form.querySelector('[data-extras]')!.setAttribute('open', '');
      listed.querySelector('[data-not-listed-text]')!.textContent = fresh.notListed ? HEARD.notListed(fresh.notListed) : '';
      steps.openAll(true);
      bar.hidden = false;
      form.dataset.review = '';
      answers.changed();
    },
    fail(message: string) { barText.textContent = message; },
  };
}
