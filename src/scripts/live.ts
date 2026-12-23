/**
 * Live phone-line status. Reads the hours JSON the server rendered into each
 * .line-status element and rewrites the label from the visitor's clock.
 */
import { lineState, type Hours } from '../lib/hours.ts';

function tick() {
  const now = new Date();

  for (const el of document.querySelectorAll<HTMLElement>('.line-status[data-hours]')) {
    const hours = JSON.parse(el.dataset.hours!) as Hours;
    const state = lineState(hours, now);
    const status = el.querySelector<HTMLElement>('[data-status]')!;
    const label = el.querySelector<HTMLElement>('[data-status-label]')!;
    const detail = el.querySelector<HTMLElement>('[data-status-detail]');
    status.dataset.state = state.state;
    label.textContent = state.label;
    if (detail) detail.textContent = state.detail;
    // Tables sort by this: open lines first, then closed, then lines with no published hours.
    const cell = el.closest<HTMLElement>('td');
    if (cell && 'liveSort' in cell.dataset) cell.dataset.v = String({ open: 0, closed: 1, unknown: 2 }[state.state]);
  }
}

tick();
setInterval(tick, 30_000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && tick());
