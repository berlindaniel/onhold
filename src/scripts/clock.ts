/** Runs the hold clock (HoldClock.astro). Only the start is stored, so it keeps the right time through a reload, a new page or a phone that sleeps. */
import { digits, elapsed, stale, worth, type Clock } from '../lib/clock.ts';
import { keep, recall } from './kept.ts';

const root = document.querySelector<HTMLElement>('[data-clock]')!;
const part = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-clock-${name}]`)!;
/** On a company's page the start button knows which company this is. */
const here = document.querySelector<HTMLElement>('[data-clock-start][data-company]')?.dataset ?? null;
const answered = root.querySelector<HTMLElement>('[data-clock-stop="yes"]')!;
let clock: Clock | null = null;
/** what the dock asks while no clock runs */
let offer: { ask: string; button: string; yes(): void } | null = null;
let ticking = 0;
let leaving = 0;

/** A clock that has stopped belongs to the report form (report-form.ts). */
function load() {
  const kept = recall<Clock>('clock');
  clock = kept && !kept.to && !stale(kept) ? kept : null;
  show();
}
function tick() {
  if (!clock) return;
  const ms = elapsed(clock);
  part('time').textContent = digits(ms);
  part('worth').textContent = worth(ms);
  root.style.setProperty('--minute', String((ms % 60_000) / 60_000));
}
function show() {
  clearInterval(ticking);
  clearTimeout(leaving);
  root.hidden = !clock && !offer;
  part('run').hidden = !clock;
  part('offer').hidden = Boolean(clock) || !offer;
  document.documentElement.toggleAttribute('data-holding', !root.hidden);
  if (!clock) {
    part('ask').textContent = offer?.ask ?? '';
    part('yes').textContent = offer?.button ?? '';
    return;
  }
  part('who').textContent = clock.name ? `On hold with ${clock.name}` : 'On hold';
  tick();
  ticking = window.setInterval(tick, 1000);
}
function run(next: Clock) {
  clock = next;
  offer = null;
  keep('clock', clock);
  show();
  answered.focus({ preventScroll: true });
}
const start = (company?: string, name?: string) => {
  run({ company: company ?? null, name: name ?? null, from: Date.now() });
  part('say').textContent = 'The hold clock has started.';
};
function stop(person: boolean) {
  if (!clock) return;
  keep('clock', { ...clock, to: Date.now(), person } satisfies Clock);
  location.href = `${root.dataset.report}${clock.company ? `?company=${clock.company}` : ''}`;
}

document.addEventListener('click', (event) => {
  const target = event.target as Element;
  const button = target.closest<HTMLElement>('[data-clock-start]');
  if (button) {
    if (clock) answered.focus({ preventScroll: true });
    else start(button.dataset.company, button.dataset.name);
  } else if (here && !clock && target.closest('a[href^="tel:"]')) {
    offer = { ask: `Time your wait with ${here.name}`, button: 'Start the hold clock', yes: () => start(here.company, here.name) };
    show();
  }
});
part('yes').addEventListener('click', () => offer?.yes());
// for a visitor who was on hold for a while before they found the clock
part('add').addEventListener('click', () => {
  if (!clock) return;
  clock.from -= 5 * 60_000;
  keep('clock', clock);
  tick();
});
for (const button of root.querySelectorAll<HTMLElement>('[data-clock-stop]')) button.addEventListener('click', () => stop(button.dataset.clockStop === 'yes'));
part('close').addEventListener('click', () => {
  const lost = clock;
  clock = null;
  keep('clock', null);
  // a long wait is easy to lose to one wrong tap
  offer = lost && { ask: 'Hold clock closed', button: 'Undo', yes: () => run(lost) };
  show();
  if (lost) leaving = window.setTimeout(() => { offer = null; show(); }, 8000);
});
// the clock of another tab, and a page that comes back from the browser's cache
addEventListener('storage', load);
addEventListener('pageshow', (event) => { if (event.persisted) load(); });
load();
