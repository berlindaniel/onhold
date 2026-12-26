/** Fills RightNow.astro: phone lines from the visitor's clock, reports from the jobs Worker. */
import { lineState, type Hours } from '../lib/hours.ts';
import { latest, waited } from './feed.ts';
import { whileSeen } from './kept.ts';

const root = document.querySelector<HTMLElement>('[data-now]')!;
const part = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-now-${name}]`)!;
const labels = JSON.parse(root.dataset.labels!) as Record<'request' | 'outcome', Record<string, string>>;
const pageOf = (slug: string) => `${root.dataset.home}c/${slug}/`;

/** Main lines with published hours, out of the list of companies on this page. */
const lines = [...document.querySelectorAll<HTMLElement>('[data-chart] tr[data-company]')].flatMap((row) => {
  const hours = row.querySelector<HTMLElement>('.line-status')?.dataset.hours;
  const known = hours && (JSON.parse(hours) as Hours);
  return known && known.kind !== 'unknown' ? [{ slug: row.dataset.company!, name: row.querySelector('.index__link')!.textContent!, hours: known }] : [];
});

/** Published hours rarely mention the days when most lines keep other hours. */
function holiday(now: Date) {
  const [month, day] = [now.getMonth(), now.getDate()];
  const thanksgiving = month === 10 && now.getDay() === 4 && day > 21 && day < 29;
  return thanksgiving || (month === 11 && day === 25) || (month === 0 && day === 1);
}

whileSeen(30_000, () => {
  const now = new Date();
  part('time').textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const states = lines.map((line) => ({ ...line, ...lineState(line.hours, now) }));
  if (!states.length) return;
  const open = states.filter((line) => line.state === 'open');
  const share = Math.round((open.length / states.length) * 100);
  part('share').textContent = `${share}%`;
  part('open').querySelector<HTMLElement>('.rail')!.style.setProperty('--value', String(share));
  part('open-label').textContent = holiday(now) ? 'Phone lines open on a normal day' : 'Phone lines open';
  part('open').hidden = false;

  // the next line to close, or the next to open when none that ever closes is open
  const soonest = (list: typeof states) => list.filter((line) => line.until !== null).sort((a, b) => a.until! - b.until!)[0];
  const next = soonest(open) ?? soonest(states);
  part('next').hidden = !next;
  if (!next) return;
  part('next-label').textContent = next.state === 'open' ? 'Closing next' : 'Opening next';
  part<HTMLAnchorElement>('next-link').textContent = next.name;
  part<HTMLAnchorElement>('next-link').href = pageOf(next.slug);
  part('next-time').textContent = next.until! < 60 ? `in ${next.until} min` : next.detail.replace(/^(Closes|Opens) /, '');
});

if (root.dataset.live) {
  const newest = latest(root.dataset.live);
  let known: Set<string> | null = null;
  whileSeen(60_000, async () => {
    const reports = await newest();
    if (!reports?.length) return;
    // Names and words from the file are set as text, never as markup.
    part('list').replaceChildren(...reports.map(({ slug, name, report }) => {
      const item = document.createElement('li');
      const link = Object.assign(document.createElement('a'), { href: `${pageOf(slug)}#ratings`, textContent: name });
      const words = document.createElement('span');
      words.textContent = [labels.request[report.request], waited(report), labels.outcome[report.outcome]].filter(Boolean).join(' · ');
      item.append(link, words);
      item.toggleAttribute('data-new', known !== null && !known.has(report.id));
      return item;
    }));
    known = new Set(reports.map(({ report }) => report.id));
    part('reports').hidden = false;
  });
}
