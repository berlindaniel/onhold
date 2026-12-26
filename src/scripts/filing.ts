/** Puts the real average in place of the estimated time to file a report, once enough reports have been timed. */
import { average, type Filing } from '../lib/filing.ts';
import { read } from './feed.ts';

const el = document.querySelector<HTMLElement>('[data-filing]');
const real = el && average(await read<Filing>(`${el.dataset.filing}/v1/filing.json`));
if (el && real) {
  el.querySelector('[data-value]')!.textContent = String(real);
  el.querySelector('[data-estimated]')?.remove();
  const unit = el.querySelector('[data-unit]');
  if (unit) unit.textContent = real === 1 ? 'minute' : 'minutes';
}
