/**
 * Hover labels. One floating label serves every mark that carries data-tip:
 *
 *   data-tip        the value, set in the numeral voice
 *   data-tip-label  what the value is
 *   data-tip-more   further lines, separated by "|"
 *
 * The same label shows on pointer hover, keyboard focus and touch. Text goes in with
 * textContent only. Every value shown here is also in the page as text or in a table,
 * so nothing depends on being able to hover.
 *
 * Marks inside a [data-tipgroup] share one tab stop; the arrow keys move between them.
 */
const tip = document.createElement('div');
tip.className = 'tip';
tip.setAttribute('role', 'tooltip');
tip.hidden = true;
const value = document.createElement('strong');
value.className = 'tip__value';
const label = document.createElement('span');
label.className = 'tip__label';
const more = document.createElement('span');
more.className = 'tip__more';
tip.append(value, label, more);
document.body.append(tip);

let current: HTMLElement | null = null;
/** Where the mouse last was, so a page that scrolls under a still pointer can be read again. */
let pointer: { x: number; y: number } | null = null;

function fill(el: HTMLElement) {
  value.textContent = el.dataset.tip ?? '';
  value.hidden = !el.dataset.tip;
  label.textContent = el.dataset.tipLabel ?? '';
  label.hidden = !el.dataset.tipLabel;
  more.replaceChildren(
    ...(el.dataset.tipMore ?? '').split('|').filter(Boolean).map((line) => {
      const row = document.createElement('span');
      row.textContent = line.trim();
      return row;
    }),
  );
  more.hidden = !el.dataset.tipMore;
}

function place(x: number, y: number, anchor?: DOMRect) {
  const gap = 12;
  const { width, height } = tip.getBoundingClientRect();
  // A host marked data-tip-side="left" keeps the label off its own contents, when there is room beside it.
  const host = current?.closest<HTMLElement>('[data-tip-side="left"]')?.getBoundingClientRect();
  if (host && host.left - width - gap >= 8) {
    const middle = anchor ? anchor.top + anchor.height / 2 : y;
    const beside = Math.min(Math.max(8, middle - height / 2), window.innerHeight - height - 8);
    tip.style.transform = `translate(${Math.round(host.left - width - gap)}px, ${Math.round(beside)}px)`;
    return;
  }
  const left = Math.min(Math.max(8, x - width / 2), window.innerWidth - width - 8);
  const top = anchor
    ? anchor.top - height - 8 >= 8 ? anchor.top - height - 8 : anchor.bottom + 8
    : y - height - gap >= 8 ? y - height - gap : y + gap + 8;
  tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
}

function show(el: HTMLElement, point?: { x: number; y: number }) {
  if (current !== el) {
    current?.classList.remove('is-tipped');
    current = el;
    el.classList.add('is-tipped');
    fill(el);
    tip.hidden = false;
  }
  if (point) place(point.x, point.y);
  else {
    const box = el.getBoundingClientRect();
    place(box.left + box.width / 2, box.top, box);
  }
}

function hide() {
  current?.classList.remove('is-tipped');
  current = null;
  tip.hidden = true;
}

const target = (node: EventTarget | null) => (node instanceof Element ? node.closest<HTMLElement>('[data-tip], [data-tip-label]') : null);

document.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  pointer = { x: event.clientX, y: event.clientY };
  const el = target(event.target);
  if (el) show(el, pointer);
  else if (!current?.matches(':focus-visible')) hide();
});
document.addEventListener('pointerleave', () => {
  pointer = null;
});
// A touch has no hover: anchor the label to the mark and leave it up until the next tap.
document.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse') return;
  const el = target(event.target);
  if (el) show(el);
  else hide();
});
document.addEventListener('focusin', (event) => {
  const el = target(event.target);
  if (el && el.matches(':focus-visible')) show(el);
});
document.addEventListener('focusout', hide);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') return hide();
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  const from = target(event.target);
  const group = from?.closest<HTMLElement>('[data-tipgroup]');
  if (!step || !from || !group) return;
  const marks = [...group.querySelectorAll<HTMLElement>('[data-tip][tabindex], [data-tip-label][tabindex]')].filter((m) => m.getClientRects().length);
  const next = marks[marks.indexOf(from) + step];
  if (!next) return;
  event.preventDefault();
  from.tabIndex = -1;
  next.tabIndex = 0;
  next.focus();
});

// When the page moves, read again what sits under the pointer or follow the focused mark.
let queued = false;
function reread() {
  queued = false;
  if (current?.matches(':focus-visible')) return show(current);
  const el = pointer ? target(document.elementFromPoint(pointer.x, pointer.y)) : null;
  if (el && pointer) show(el, pointer);
  else hide();
}
for (const type of ['scroll', 'resize'] as const) {
  window.addEventListener(type, () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(reread);
  }, { passive: true, capture: true });
}
