/** What the controls of the report form say about themselves: the bot share in words, the stars in words, fields that only some answers need. */
import { DUEL, STARS, shareWords } from '../lib/ask.ts';
import type { RatingField } from '../lib/ask.ts';
import type { Answers } from './report-answers.ts';

export function reportControls(form: HTMLFormElement, answers: Answers) {
  const find = <T extends HTMLElement>(selector: string) => form.querySelector<T>(selector)!;
  const slider = find<HTMLInputElement>('input[name="ai_share"]');
  const comment = find<HTMLTextAreaElement>('textarea[name="comment"]');
  const ratings = Object.keys(STARS) as RatingField[];
  const chosen = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value;

  function starWords(field: RatingField, hover?: number) {
    const value = hover ?? answers.expected(field);
    const words = STARS[field].words;
    answers.asks.get(field)!.querySelector('[data-stars-word]')!.textContent =
      value === null ? `1 is “${words[0].toLowerCase()}”, 5 is “${words[4].toLowerCase()}”` : words[Number(value) - 1];
  }

  function duel() {
    const [person, bot] = [!answers.skipped('rating_people'), !answers.skipped('rating_automation')];
    const line = find('[data-duel-line]');
    line.textContent = person && bot ? ''
      : person ? DUEL.person : bot ? DUEL.bot : DUEL.none;
    line.hidden = !line.textContent;
    find('[data-duel]').toggleAttribute('data-single', person !== bot);
  }

  function refresh() {
    const share = answers.expected('ai_share');
    const words = share === null ? 'Slide to answer' : shareWords(Number(share));
    find('[data-out="ai_share"]').textContent = words;
    slider.setAttribute('aria-valuetext', answers.pending.has('ai_share') ? `${words}, our best guess` : words);
    slider.style.setProperty('--value', slider.value);
    form.toggleAttribute('data-person', answers.expected('reached_human') === true);
    find('[data-only="other-day"]').hidden = chosen('contacted_on') !== 'other';
    find('[data-only="more-contacts"]').hidden = chosen('contacts') !== 'more';
    find('[data-count]').textContent = String(comment.value.length);
    for (const field of ratings) starWords(field);
    duel();
  }
  answers.onChange(refresh);

  // the word of the star under the pointer
  for (const field of ratings) {
    const ask = answers.asks.get(field)!;
    ask.addEventListener('pointerover', (event) => {
      const star = (event.target as Element).closest('label')?.querySelector('input');
      if (event.pointerType === 'mouse' && star) starWords(field, Number(star.value));
    });
    ask.addEventListener('pointerleave', () => starWords(field));
  }
}
