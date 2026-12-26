/** The card beside the report form. It fills in with every answer, and after sending it is the receipt. */
import { dayWords } from '../lib/ask.ts';
import { OUTCOME } from '../lib/labels.ts';
import type { Field } from '../lib/ask.ts';
import type { Report } from '../../pipeline/schema.ts';
import type { Answers } from './report-answers.ts';

export function reportCard(card: HTMLElement, form: HTMLFormElement, answers: Answers) {
  const find = (name: string) => card.querySelector<HTMLElement>(`[data-card-${name}]`)!;
  const put = (name: string, text: string | null) => {
    const el = find(name);
    el.textContent = text ?? '–';
    el.toggleAttribute('data-blank', text === null);
  };
  const number = (field: Field) => { const value = answers.read(field); return value === null ? null : Number(value); };

  function logo() {
    const slug = answers.read('company');
    const place = find('logo');
    if ((place.dataset.slug ?? '') === (slug ?? '')) return;
    place.dataset.slug = String(slug ?? '');
    // the list of companies on this page already holds every mark
    const native = form.querySelector<HTMLSelectElement>('select[name="company"]')!;
    const mark = slug && form.querySelector(`#company-list [data-index="${native.selectedIndex}"] .logo`)?.cloneNode(true) as HTMLElement | undefined;
    mark && mark.querySelector('img')?.removeAttribute('loading');
    place.replaceChildren(...(mark ? [mark] : []));
  }

  function refresh() {
    logo();
    put('company', answers.companyName() || null);
    const day = answers.problem('contacted_on') ? null : answers.read('contacted_on');
    const about = [answers.read('request') && answers.labelOf('request'), answers.read('channel') && answers.labelOf('channel'), day && dayWords(String(day), 'short')].filter(Boolean);
    find('about').textContent = about.length ? about.join(' · ') : 'This fills in as you answer.';

    const person = answers.read('reached_human');
    const wait = answers.problem('minutes_to_human') ? null : number('minutes_to_human');
    const hours = wait === null ? 0 : Math.floor(wait / 60);
    put('wait', person === false ? 'No person' : wait === null ? null : wait >= 1440 ? '24+' : wait < 100 ? String(wait) : `${hours}:${String(wait % 60).padStart(2, '0')}`);
    find('wait').toggleAttribute('data-words', person === false);
    find('wait-unit').textContent = person === false || wait === null ? '' : wait >= 1440 ? 'hours to a person' : wait < 100 ? `min to a person` : 'hours to a person';

    const share = number('ai_share');
    const split = find('split');
    split.toggleAttribute('data-blank', share === null);
    split.toggleAttribute('data-person', person === true);
    split.style.setProperty('--bot', String(share ?? 0));
    put('share-bot', share === null ? null : `${share}%`);
    put('share-person', share === null || person !== true ? null : `${100 - share}%`);
    find('share-person-side').hidden = person === false;

    for (const field of ['rating_people', 'rating_automation', 'rating_overall'] as const) {
      const row = card.querySelector<HTMLElement>(`[data-card-stars="${field}"]`)!;
      row.hidden = answers.skipped(field) && (answers.read('reached_human') !== null || field !== 'rating_people');
      const value = number(field);
      row.style.setProperty('--on', String(value ?? 0));
      const figure = row.querySelector('[data-value]')!;
      figure.textContent = value === null ? '–' : `${value} of 5`;
      figure.toggleAttribute('data-blank', value === null);
    }
    const outcome = answers.read('outcome') as Report['outcome'] | null;
    const times = number('contacts');
    put('outcome', outcome && [OUTCOME[outcome], times !== null && !answers.problem('contacts') && times > 1 && `after ${times} tries`].filter(Boolean).join(' '));
  }
  answers.onChange(refresh);
}
