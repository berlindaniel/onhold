/**
 * The list under a field, the same for the company search and every select.
 * The field keeps the focus. Arrow keys move through the options shown, Enter takes one, Escape or a press outside closes.
 */
export interface Listbox {
  readonly isOpen: boolean;
  readonly active: HTMLElement | null;
  open(on: boolean): void;
  activate(option: HTMLElement | null): void;
  /** options not filtered out */
  shown(): HTMLElement[];
}

export function listbox(field: HTMLElement, panel: HTMLElement, choose: (option: HTMLElement) => void, beforeOpen = () => {}): Listbox {
  const options = [...panel.querySelectorAll<HTMLElement>('[role="option"]')];
  let active: HTMLElement | null = null;
  /** In a search the option at hand is the selected one. In a select that is the value, which select.ts marks. */
  const mark = (on: boolean) => { if (field instanceof HTMLInputElement) active?.setAttribute('aria-selected', String(on)); };
  const shown = () => options.filter((option) => !option.hidden);

  function activate(option: HTMLElement | null) {
    mark(false);
    active?.removeAttribute('data-active');
    active = option;
    mark(true);
    active?.setAttribute('data-active', '');
    active?.scrollIntoView({ block: 'nearest' });
    if (active) field.setAttribute('aria-activedescendant', active.id);
    else field.removeAttribute('aria-activedescendant');
  }
  function open(on: boolean) {
    if (on === !panel.hidden) return;
    panel.hidden = !on;
    field.setAttribute('aria-expanded', String(on));
    if (on) beforeOpen();
    else activate(null);
  }

  field.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault();
      open(false);
    } else if (event.key === 'Enter' && !panel.hidden && active) {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const opened = panel.hidden;
      open(true);
      const list = shown();
      // the first press on a closed list only shows what is chosen
      if (!list.length || (opened && active)) return;
      const at = active ? list.indexOf(active) : step > 0 ? -1 : list.length;
      activate(list[(at + step + list.length) % list.length]);
    }
  });
  // one highlight for pointer and keys
  panel.addEventListener('pointermove', (event) => {
    const option = (event.target as Element).closest<HTMLElement>('[role="option"]');
    if (option && option !== active) activate(option);
  });
  // pressing an option must not take the focus, or the list would close under the pointer
  panel.addEventListener('mousedown', (event) => event.preventDefault());
  // the Tab key may move on to a link inside the panel
  for (const el of [field, panel]) el.addEventListener('focusout', (event) => {
    const to = event.relatedTarget as Node | null;
    if (!to || !(field.contains(to) || panel.contains(to))) open(false);
  });
  document.addEventListener('pointerdown', (event) => {
    const target = event.target as Node;
    if (!panel.contains(target) && !field.contains(target)) open(false);
  });

  return { get isOpen() { return !panel.hidden; }, get active() { return active; }, open, activate, shown };
}
