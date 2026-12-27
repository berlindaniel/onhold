/**
 * The answers on the report form. The controls hold them, and this reads and writes the controls by field name.
 *
 * An answer can also be pending: worked out from a told story, shown on its control, and not yet the visitor's.
 * A pending answer reads as no answer everywhere, so it can never be sent.
 */
import { WRONG } from '../lib/ask.ts';
import type { Field } from '../lib/ask.ts';

export type Value = string | number | boolean;

const FIELDS: Field[] = [
  'company', 'request', 'channel', 'contacted_on', 'reached_human', 'minutes_to_human', 'ai_share', 'reached_by', 'outcome', 'contacts',
  'rating_people', 'rating_automation', 'rating_access', 'rating_speed', 'rating_resolution', 'rating_overall', 'recommend',
  'comment', 'contacted_hour', 'total_minutes', 'cost_usd',
];
const OPTIONAL = new Set<Field>(['reached_by', 'comment', 'contacted_hour', 'total_minutes', 'cost_usd']);
export const needed = (field: Field) => !OPTIONAL.has(field);
const DAY_MINUTES = 1440;

/** The visitor's own day, not the one in UTC. `back` days ago. */
export function localDay(back = 0): string {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - back)).toISOString().slice(0, 10);
}

export type Answers = ReturnType<typeof reportAnswers>;

export function reportAnswers(form: HTMLFormElement) {
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const company = form.elements.namedItem('company') as HTMLSelectElement;
  const comment = form.elements.namedItem('comment') as HTMLTextAreaElement;
  const share = input('ai_share');
  const date = input('contacted_day');
  const pending = new Map<Field, Value>();
  const listeners: ((field: Field | null) => void)[] = [];

  const asks = new Map([...form.querySelectorAll<HTMLElement>('[data-ask]')].map((el) => [el.dataset.ask as Field, el]));
  const askOf = (el: Element) => (el.closest<HTMLElement>('[data-ask]')?.dataset.ask ?? null) as Field | null;
  const radios = (field: Field) => [...asks.get(field)!.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${field}"]`)];
  const picked = (field: Field) => radios(field).find((radio) => radio.checked)?.value ?? '';
  /** "Post this" or "Leave it out", under a comment that came from a told story. */
  const posts = [...form.querySelectorAll<HTMLInputElement>('input[name="comment_post"]')];
  const post = () => posts.find((radio) => radio.checked)?.value;

  date.max = localDay();
  // a day short of the limit: an evening in the US is already tomorrow for the Worker
  date.min = localDay(364);

  /** What the controls show, chosen or pending. */
  function shown(field: Field): Value | null {
    const numberIn = (name: string) => (input(name).value.trim() === '' ? null : Number(input(name).value));
    switch (field) {
      case 'company': return company.value || null;
      case 'comment': return post() === 'no' ? null : comment.value.trim() || null;
      case 'contacted_on': return picked(field) ? date.value || null : null;
      case 'reached_human': return picked(field) ? picked(field) === 'yes' : null;
      case 'minutes_to_human': {
        if (input('wait_day').checked) return DAY_MINUTES;
        const [hours, minutes] = [numberIn('wait_hours'), numberIn('wait_minutes')];
        return hours === null && minutes === null ? null : (hours ?? 0) * 60 + (minutes ?? 0);
      }
      case 'ai_share': return share.hasAttribute('data-unset') ? null : Number(share.value);
      case 'contacts': return picked(field) === 'more' ? numberIn('contacts_more') : picked(field) ? Number(picked(field)) : null;
      case 'contacted_hour': return input(field).value ? Number(input(field).value.slice(0, 2)) : null;
      case 'total_minutes':
      case 'cost_usd': return numberIn(field);
      default: return picked(field) ? (field.startsWith('rating_') || field === 'recommend' ? Number(picked(field)) : picked(field)) : null;
    }
  }
  const read = (field: Field): Value | null => (pending.has(field) || skipped(field) ? null : shown(field));
  /** The answer, or the one we think it is. */
  const expected = (field: Field): Value | null => pending.get(field) ?? shown(field);

  /** Left out for this contact, whatever was entered before. */
  function skipped(field: Field): boolean {
    if (field === 'minutes_to_human' || field === 'reached_by' || field === 'rating_people') return expected('reached_human') !== true;
    if (field === 'rating_automation') return expected('ai_share') === 0;
    return false;
  }

  /** What is wrong with an answer, in words. Null when nothing is. */
  function problem(field: Field): string | null {
    if (skipped(field)) return null;
    const bad = [...asks.get(field)!.querySelectorAll('input')].some((el) => el.validity.badInput);
    const value = shown(field);
    const outside = (max: number) => bad || (typeof value === 'number' && (value < 0 || value > max));
    const whole = typeof value !== 'number' || Number.isInteger(value);
    switch (field) {
      case 'contacted_on': return !value ? null : String(value) > localDay() ? WRONG.future : String(value) < localDay(364) ? WRONG.old : null;
      case 'minutes_to_human': return outside(DAY_MINUTES) ? WRONG.wait : whole ? null : WRONG.whole;
      case 'contacts': return outside(50) || value === 0 || !whole ? WRONG.contacts : null;
      case 'total_minutes': return outside(10_080) ? WRONG.amount : whole ? null : WRONG.whole;
      case 'cost_usd': return outside(100_000) ? WRONG.amount : null;
      // typing stops at the limit, taking a name out does not
      case 'comment': return comment.value.trim().length > comment.maxLength ? WRONG.comment(comment.maxLength) : null;
      default: return null;
    }
  }
  /** Still to be answered, or answered with something that cannot be. Nothing is required of a comment but a yes or no to ours. */
  const open = (field: Field) =>
    !skipped(field) && (problem(field) !== null || (needed(field) ? read(field) === null : field === 'comment' && pending.has(field)));

  const pick = (field: Field, value: string) => { for (const radio of radios(field)) radio.checked = radio.value === value; };
  function show(field: Field, value: Value | null) {
    const text = value === null ? '' : String(value);
    switch (field) {
      case 'company':
        company.value = text;
        company.dispatchEvent(new Event('onhold:sync'));
        break;
      case 'comment':
        comment.value = text;
        for (const radio of posts) radio.checked = false;
        break;
      case 'contacted_on':
        date.value = text;
        pick(field, !text ? '' : text === localDay() ? 'today' : text === localDay(1) ? 'yesterday' : 'other');
        break;
      case 'reached_human': pick(field, value === null ? '' : value ? 'yes' : 'no'); break;
      case 'minutes_to_human': {
        const minutes = Number(value);
        input('wait_day').checked = minutes >= DAY_MINUTES;
        const parts = value === null || minutes >= DAY_MINUTES ? ['', ''] : [minutes >= 60 ? String(Math.floor(minutes / 60)) : '', String(minutes % 60)];
        [input('wait_hours').value, input('wait_minutes').value] = parts;
        break;
      }
      case 'ai_share':
        share.toggleAttribute('data-unset', value === null);
        share.value = text || '50';
        break;
      case 'contacts':
        pick(field, Number(value) > 4 ? 'more' : text);
        input('contacts_more').value = Number(value) > 4 ? text : '';
        break;
      case 'contacted_hour': input(field).value = value === null ? '' : `${text.padStart(2, '0')}:00`; break;
      case 'total_minutes':
      case 'cost_usd': input(field).value = text; break;
      default: pick(field, text);
    }
  }
  const changed = (field: Field | null = null) => { for (const listener of listeners) listener(field); };

  /** Controls that can hold a value without it counting as chosen. The rest stay empty and only carry a mark. */
  const HOLDS = new Set<Field>(['minutes_to_human', 'contacted_hour', 'total_minutes', 'cost_usd', 'comment']);
  /** Shows a value as ours, not theirs. */
  function suggest(field: Field, value: Value) {
    pending.delete(field);
    show(field, HOLDS.has(field) ? value : null);
    pending.set(field, value);
  }
  function set(field: Field, value: Value | null) {
    pending.delete(field);
    show(field, value);
  }
  /** Theirs from here on. */
  function accept(field: Field) {
    const value = pending.get(field);
    if (value === undefined) return;
    set(field, value);
    changed(field);
  }

  form.addEventListener('input', (event) => {
    const el = event.target as HTMLInputElement;
    const field = askOf(el);
    if (!field) return;
    // the striped one was tapped: that is a yes, and it may hold more than its label says, such as a date
    if (el.type === 'radio' && el.hasAttribute('data-ours') && pending.has(field)) return accept(field);
    // Editing our pick of the story does not post it, and a comment left out waits for a new yes once it is edited.
    if (el.name !== 'comment') pending.delete(field);
    else if (!el.value.trim()) pending.delete(field);
    else if (post() === 'no') {
      for (const radio of posts) radio.checked = false;
      pending.set(field, el.value);
    }
    if (el.name === 'wait_day' && el.checked) input('wait_hours').value = input('wait_minutes').value = '';
    else if (el.name === 'wait_hours' || el.name === 'wait_minutes') input('wait_day').checked = false;
    if (el === share) share.removeAttribute('data-unset');
    // the date is fixed when the day is chosen, also when the page is still open tomorrow
    if (el.name === 'contacted_on') date.value = el.value === 'today' ? localDay() : el.value === 'yesterday' ? localDay(1) : '';
    changed(field);
    if (el.name === 'contacted_on' && el.value === 'other') date.focus();
    if (el.name === 'contacts' && el.value === 'more') input('contacts_more').focus();
  });
  // a tap where the thumb already is moves nothing, and is an answer all the same
  share.addEventListener('click', () => {
    if (!share.hasAttribute('data-unset')) return;
    share.removeAttribute('data-unset');
    pending.delete('ai_share');
    changed('ai_share');
  });

  return {
    fields: FIELDS, asks, pending: pending as ReadonlyMap<Field, Value>,
    read, expected, skipped, problem, open, set, suggest, accept, changed,
    /** Runs after every change, with the field that changed, or null when several did. */
    onChange: (listener: (field: Field | null) => void) => { listeners.push(listener); },
    companyName: () => (company.value ? company.selectedOptions[0].text : ''),
    nameOf: (slug: string) => [...company.options].find((option) => option.value === slug)?.text ?? slug,
    /** the words on the chosen chip, or on the one with this value */
    labelOf: (field: Field, value = picked(field)) => radios(field).find((radio) => radio.value === value)?.closest('label')?.textContent?.trim() ?? '',
    /** The comment as it stands, whether it was posted or left out, and whether that is still to be decided. For when the page loads again. */
    comment: {
      get: () => ({ text: comment.value, post: post() ?? null, undecided: pending.has('comment') }),
      set({ text, post: choice, undecided }: { text: string; post: string | null; undecided: boolean }) {
        if (undecided) return suggest('comment', text);
        set('comment', text);
        for (const radio of posts) radio.checked = radio.value === choice;
      },
    },
    /** To the first control of a question, or the one already chosen. */
    focus(field: Field) {
      const ask = asks.get(field)!;
      // "Another day" and "More" are answered in the box beside them
      const typed = field === 'contacted_on' && picked(field) === 'other' ? date : field === 'contacts' && picked(field) === 'more' ? input('contacts_more') : null;
      const first = typed ?? ask.querySelector<HTMLElement>('input:checked') ?? ask.querySelector<HTMLElement>('input:not([type="hidden"]), textarea');
      first?.focus({ preventScroll: true });
    },
  };
}
