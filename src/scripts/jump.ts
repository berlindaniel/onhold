/**
 * Top-bar company finder. The list opens with the field and narrows as the visitor types.
 * On the index the same words filter the table.
 */
import { listbox } from './listbox.ts';

const form = document.querySelector<HTMLFormElement>('[data-jump]')!;
const input = form.querySelector<HTMLInputElement>('input')!;
const panel = form.querySelector<HTMLElement>('[data-jump-panel]')!;
const none = form.querySelector<HTMLElement>('[data-jump-none]')!;
const options = [...panel.querySelectorAll<HTMLElement>('[role="option"]')];

/** Enter takes the first name that starts with the words, or else the first that holds them. */
function narrow() {
  const query = input.value.trim().toLowerCase();
  for (const option of options) option.hidden = !option.dataset.name!.includes(query);
  const hits = list.shown();
  none.hidden = hits.length > 0;
  list.activate(query ? hits.find((option) => option.dataset.name!.startsWith(query)) ?? hits[0] ?? null : null);
}
const go = (option: HTMLElement) => option.querySelector('a')!.click();
const list = listbox(input, panel, go, narrow);

input.addEventListener('focus', () => list.open(true));
input.addEventListener('click', () => list.open(true));
input.addEventListener('input', () => {
  list.open(true);
  narrow();
  document.dispatchEvent(new CustomEvent('onhold:search', { detail: input.value }));
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (list.active) go(list.active);
  else list.open(true);
});
