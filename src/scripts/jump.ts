/**
 * Top-bar company finder. The list opens with the field and narrows as the visitor types.
 * Arrow keys choose, Enter goes to the company, Escape closes. On the index the same words filter the table.
 */
const form = document.querySelector<HTMLFormElement>('[data-jump]')!;
const input = form.querySelector<HTMLInputElement>('input')!;
const panel = form.querySelector<HTMLElement>('[data-jump-panel]')!;
const none = form.querySelector<HTMLElement>('[data-jump-none]')!;
const options = [...panel.querySelectorAll<HTMLElement>('[role="option"]')];
let active: HTMLElement | null = null;

const shown = () => options.filter((option) => !option.hidden);

function activate(option: HTMLElement | null) {
  active?.setAttribute('aria-selected', 'false');
  active = option;
  active?.setAttribute('aria-selected', 'true');
  active?.scrollIntoView({ block: 'nearest' });
  if (active) input.setAttribute('aria-activedescendant', active.id);
  else input.removeAttribute('aria-activedescendant');
}
function open(on: boolean) {
  panel.hidden = !on;
  input.setAttribute('aria-expanded', String(on));
  if (!on) activate(null);
}
/** Names that start with the words come first in choice, not in order. */
function narrow() {
  const query = input.value.trim().toLowerCase();
  for (const option of options) option.hidden = !option.dataset.name!.includes(query);
  const hits = shown();
  none.hidden = hits.length > 0;
  activate(query ? hits.find((option) => option.dataset.name!.startsWith(query)) ?? hits[0] ?? null : null);
}

input.addEventListener('focus', () => { narrow(); open(true); });
input.addEventListener('click', () => open(true));
input.addEventListener('input', () => {
  open(true);
  narrow();
  document.dispatchEvent(new CustomEvent('onhold:search', { detail: input.value }));
});
input.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !panel.hidden) {
    event.preventDefault();
    open(false);
  }
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  open(true);
  const list = shown();
  if (!list.length) return;
  const at = active ? list.indexOf(active) : step > 0 ? -1 : list.length;
  activate(list[(at + step + list.length) % list.length]);
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (active) active.querySelector('a')!.click();
  else open(true);
});
// pressing an option must not take the focus, or the list would close under the pointer
panel.addEventListener('mousedown', (event) => event.preventDefault());
input.addEventListener('blur', () => open(false));
