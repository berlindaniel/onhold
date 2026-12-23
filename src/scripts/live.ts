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
    // Rows on the chart sort and filter by this.
    el.closest<HTMLElement>('[data-company]')?.setAttribute('data-open', state.state);
    if ('primary' in el.dataset && state.state !== 'unknown') {
      primaryKnown++;
      if (state.state === 'open') primaryOpen++;
    }
  }

  const counter = document.querySelector<HTMLElement>('[data-open-count]');
  if (counter && primaryKnown) {
    counter.textContent = `${primaryOpen} of the ${primaryKnown} main phone lines with published hours are open right now`;
  }

  for (const strip of document.querySelectorAll<HTMLElement>('.week[data-week-tz]')) {
    const minute = weekMinuteIn(strip.dataset.weekTz!, now);
    const day = Math.floor(minute / 1440);
    strip.querySelectorAll<HTMLElement>('.week__row').forEach((row, i) => {
      row.toggleAttribute('data-today', i === day);
      row.querySelector('.week__now')?.remove();
      if (i !== day) return;
      const marker = document.createElement('span');
      marker.className = 'week__now';
      marker.style.left = `${((minute % 1440) / 1440) * 100}%`;
      row.querySelector('.week__track')!.append(marker);
    });
  }
}

tick();
setInterval(tick, 30_000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && tick());
