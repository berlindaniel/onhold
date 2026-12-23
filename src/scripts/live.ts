/**
 * Live phone-line status. Reads the hours JSON the server rendered into each
 * .line-status element and rewrites the label from the visitor's clock, once a minute.
 */
import { lineState, weekMinuteIn, type Hours } from '../lib/hours.ts';

function tick() {
  const now = new Date();
  let primaryOpen = 0;
  let primaryKnown = 0;

  for (const el of document.querySelectorAll<HTMLElement>('.line-status[data-hours]')) {
    const hours = JSON.parse(el.dataset.hours!) as Hours;
    const state = lineState(hours, now);
    const status = el.querySelector<HTMLElement>('[data-status]')!;
    const label = el.querySelector<HTMLElement>('[data-status-label]')!;
    const detail = el.querySelector<HTMLElement>('[data-status-detail]');
    status.dataset.state = state.state;
    label.textContent = hours.kind === 'always' ? 'Open 24/7' : state.label;
    if (detail) detail.textContent = state.detail;
    // Tables sort by this: open lines first, then closed, then lines with no published hours.
    const cell = el.closest<HTMLElement>('td');
    if (cell && 'liveSort' in cell.dataset) cell.dataset.v = String({ open: 0, closed: 1, unknown: 2 }[state.state]);
    if ('primary' in el.dataset && state.state !== 'unknown') {
      primaryKnown++;
      if (state.state === 'open') primaryOpen++;
    }
  }

  const counter = document.querySelector<HTMLElement>('[data-open-count]');
  if (counter && primaryKnown) {
    counter.textContent = `${primaryOpen} of ${primaryKnown} main lines open now`;
    counter.toggleAttribute('data-live', primaryOpen > 0);
  }

  // Every week strip, large or small, gets a marker at the present moment in the line's own timezone.
  for (const strip of document.querySelectorAll<HTMLElement>('[data-week-tz]')) {
    const minute = weekMinuteIn(strip.dataset.weekTz!, now);
    const day = Math.floor(minute / 1440);
    strip.querySelectorAll<HTMLElement>('[data-week-row]').forEach((row, i) => {
      row.toggleAttribute('data-today', i === day);
      row.querySelector('.week__now')?.remove();
      if (i !== day) return;
      const marker = document.createElement('span');
      marker.className = 'week__now';
      marker.style.left = `${((minute % 1440) / 1440) * 100}%`;
      (row.querySelector('[data-week-track]') ?? row).append(marker);
    });
  }
}

tick();
setInterval(tick, 30_000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && tick());
