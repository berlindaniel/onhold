/**
 * Runs every Select.astro. The browser's own select holds the value: a choice here sets it and fires its usual events.
 * A script that sets the value itself sends `onhold:sync` to it, so the button shows the new value.
 */
import { listbox } from './listbox.ts';

for (const root of document.querySelectorAll<HTMLElement>('[data-select]')) {
  const field = root.querySelector<HTMLInputElement>('[data-select-search]');
  if (field) search(root, field);
  else select(root);
}

/** A field to type in. Its words narrow the list; only a choice from the list sets the value. */
function search(root: HTMLElement, field: HTMLInputElement) {
  const native = root.querySelector('select')!;
  const panel = root.querySelector<HTMLElement>('[data-select-panel]')!;
  const none = root.querySelector<HTMLElement>('[data-select-none]')!;
  const count = root.querySelector<HTMLElement>('[data-select-count]')!;
  const options = [...panel.querySelectorAll<HTMLElement>('[role="option"]')];
  const chosen = () => options.find((option) => Number(option.dataset.index) === native.selectedIndex) ?? null;
  const label = (option: HTMLElement) => native.options[Number(option.dataset.index)].text;
  /** false while the field shows the choice, so that opening it lists everything */
  let typing = false;

  /** Enter takes the first name that starts with the words, or else the first that holds them. */
  function narrow() {
    const query = typing ? field.value.trim().toLowerCase() : '';
    for (const option of options) option.hidden = !option.dataset.name!.includes(query);
    const hits = list.shown();
    none.hidden = hits.length > 0;
    count.textContent = query ? `Results: ${hits.length}` : '';
    list.activate(query ? hits.find((option) => option.dataset.name!.startsWith(query)) ?? hits[0] ?? null : chosen());
  }
  function set(index: number) {
    if (native.selectedIndex === index) return;
    native.selectedIndex = index;
    native.dispatchEvent(new Event('input', { bubbles: true }));
    native.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function sync() {
    typing = false;
    const option = chosen();
    field.value = option ? label(option) : '';
  }
  function choose(option: HTMLElement) {
    list.open(false);
    native.selectedIndex === Number(option.dataset.index) ? sync() : set(Number(option.dataset.index));
  }
  const list = listbox(field, panel, choose, () => {
    narrow();
    panel.scrollIntoView({ block: 'nearest' });
  });

  native.tabIndex = -1;
  native.setAttribute('aria-hidden', 'true');
  native.addEventListener('focus', () => field.focus());
  native.addEventListener('change', sync);
  native.addEventListener('onhold:sync', sync);
  addEventListener('pageshow', sync);
  sync();

  field.addEventListener('click', () => {
    if (!list.isOpen && !typing) field.select();
    list.open(true);
  });
  field.addEventListener('input', () => {
    typing = true;
    list.open(true);
    narrow();
  });
  // Left with a full name typed: that is the choice. Left empty: none. Anything else goes back to the last choice.
  field.addEventListener('blur', () => {
    if (!typing) return;
    const words = field.value.trim().toLowerCase();
    const exact = options.find((option) => label(option).toLowerCase() === words);
    if (exact) choose(exact);
    else if (!words) set(0);
    sync();
  });
  panel.addEventListener('click', (event) => {
    const option = (event.target as Element).closest<HTMLElement>('[role="option"]');
    if (option) choose(option);
  });
}

function select(root: HTMLElement) {
  const native = root.querySelector('select')!;
  const button = root.querySelector('button')!;
  const value = root.querySelector<HTMLElement>('[data-select-value]')!;
  const panel = root.querySelector<HTMLElement>('[data-select-panel]')!;
  const options = [...panel.querySelectorAll<HTMLElement>('[role="option"]')];
  const chosen = () => options.find((option) => Number(option.dataset.index) === native.selectedIndex) ?? null;

  function sync() {
    const option = chosen();
    for (const x of options) x.setAttribute('aria-selected', String(x === option));
    value.textContent = `${option ? root.dataset.prefix : ''}${native.selectedOptions[0]?.text ?? ''}`;
    value.classList.toggle('is-empty', !option);
  }
  function choose(option: HTMLElement) {
    list.open(false);
    if (option === chosen()) return;
    native.selectedIndex = Number(option.dataset.index);
    native.dispatchEvent(new Event('input', { bubbles: true }));
    native.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const list = listbox(button, panel, choose, () => {
    list.activate(chosen());
    panel.scrollIntoView({ block: 'nearest' });
  });

  native.tabIndex = -1;
  native.setAttribute('aria-hidden', 'true');
  // a label or a form check that focuses the select means the button
  native.addEventListener('focus', () => button.focus());
  native.addEventListener('change', sync);
  native.addEventListener('onhold:sync', sync);
  addEventListener('pageshow', sync);
  sync();

  button.addEventListener('click', () => {
    button.focus();  // Safari does not focus a pressed button
    list.open(!list.isOpen);
  });
  panel.addEventListener('click', (event) => {
    const option = (event.target as Element).closest<HTMLElement>('[role="option"]');
    if (option) choose(option);
  });

  let typed = '';
  let pause = 0;
  button.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === ' ' && !typed) {
      event.preventDefault();
      if (list.active) choose(list.active);
      else list.open(true);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      list.open(true);
      list.activate(options.at(event.key === 'Home' ? 0 : -1)!);
    } else if (event.key.length === 1) {
      event.preventDefault();
      typed += event.key.toLowerCase();
      clearTimeout(pause);
      pause = window.setTimeout(() => { typed = ''; }, 700);
      const hit = options.find((option) => option.textContent!.trim().toLowerCase().startsWith(typed));
      list.open(true);
      if (hit) list.activate(hit);
    }
  });
  button.addEventListener('keyup', (event) => { if (event.key === ' ') event.preventDefault(); });
}
