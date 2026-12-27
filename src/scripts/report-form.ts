/** The report page: puts the parts together. The answers live in the form's controls, the parts read them from there. */
import { SEND } from '../lib/ask.ts';
import type { Field } from '../lib/ask.ts';
import { botTest } from '../lib/bot-test.ts';
import { clockAnswers, type Clock } from '../lib/clock.ts';
import type { Draft } from '../../shared/draft.ts';
import { review } from './draft.ts';
import { filed, remember } from './filed.ts';
import { keep as store, recall } from './kept.ts';
import { reportAnswers } from './report-answers.ts';
import { reportCard } from './report-card.ts';
import { reportControls } from './report-controls.ts';
import { forget, fresh, load, save } from './report-saved.ts';
import { receipt, report, send } from './report-send.ts';
import { reportSteps } from './report-steps.ts';
import { storyBox } from './story.ts';

const page = document.querySelector<HTMLElement>('[data-report-page]')!;
const form = page.querySelector<HTMLFormElement>('[data-report-form]')!;
const answers = reportAnswers(form);
const steps = reportSteps(form, answers);
const checked = review(form, answers, steps);
reportControls(form, answers);
reportCard(page.querySelector('[data-card]')!, form, answers);
page.querySelector<HTMLElement>('[data-filed]')!.hidden = !filed().length;

const botEl = page.querySelector<HTMLElement>('[data-bot-test]');
let from: Element | null = null;
const bot = botEl && botTest(botEl.querySelector('[data-bot-widget]')!, form.dataset.sitekey!, {
  quiet: true,
  onAsk(asking) {
    if (asking === botEl.hasAttribute('data-asking')) return;
    botEl.toggleAttribute('data-asking', asking);
    // the box comes last in the page, so the Tab key would take a while to find it
    if (asking) {
      from = document.activeElement;
      botEl.focus({ preventScroll: true });
    } else if (from instanceof HTMLElement) from.focus({ preventScroll: true });
  },
});

/* ---- kept in this tab, so that a reload loses nothing ---- */

const wanted = [...form.querySelector<HTMLSelectElement>('select[name="company"]')!.options].find((o) => o.value && o.value === new URLSearchParams(location.search).get('company'))?.value;
let saved = load() ?? fresh();
/** A hold clock the visitor just stopped (clock.ts). It fills in what it measured, once. */
const kept = recall<Clock>('clock');
const timed = kept?.to ? kept : null;
if (timed) store('clock', null);
// a link from another company's page starts another report
if (wanted && saved.answers.company && saved.answers.company !== wanted) saved = fresh();
let sent = false;
let told = '';

/** Adds the time since the last tap or key. A pause counts as a minute at most, so a form left open doesn't grow. */
let last = Date.now();
function spend() {
  const now = Date.now();
  saved.spent = (saved.spent ?? 0) + Math.min(now - last, 60_000);
  last = now;
}
for (const type of ['pointerdown', 'keydown']) form.addEventListener(type, spend, { passive: true });

const box = page.querySelector<HTMLElement>('[data-story]');
const story = box && bot && storyBox(box, bot, {
  drafted(draft: Draft, from: string) {
    told = from;
    checked.apply(draft, from);
    page.querySelector<HTMLElement>('[data-story-or]')!.hidden = true;
  },
  changed: () => keep(),
});

function keep() {
  if (sent) return;
  const drafted = new Set<Field>(checked.draft?.answers.map(({ field }) => field));
  const given = answers.fields.filter((field) => field !== 'comment' && !answers.pending.has(field) && (answers.read(field) !== null || drafted.has(field)));
  save({
    ...saved,
    answers: Object.fromEntries(given.map((field) => [field, answers.read(field)])),
    comment: answers.comment.get(), story: story ? story.text : '', told, draft: checked.draft,
  });
}

if (story) story.text = saved.story;
if (story && saved.draft) {
  told = saved.told;
  checked.apply(saved.draft, told);
  story.done(true, false);
  page.querySelector<HTMLElement>('[data-story-or]')!.hidden = true;
}
for (const [field, value] of Object.entries(saved.answers)) answers.set(field as Field, value);
answers.comment.set(saved.comment);
if (wanted) {
  answers.set('company', wanted);
  // used once: after a reload the saved answers count, whatever company they are about by then
  history.replaceState(null, '', location.pathname);
}
if (timed) {
  for (const [field, value] of Object.entries(clockAnswers(timed))) answers.set(field as Field, value);
  // the hour goes along with the report, so it has to show
  form.querySelector<HTMLDetailsElement>('[data-extras]')!.open = true;
}
answers.changed();
if (timed) keep();
if (!checked.draft) steps.begin();
// the clock has begun the form already, so that is where to go on
if (timed) form.scrollIntoView({ block: 'start' });
answers.onChange(keep);
page.removeAttribute('data-loading');

/* ---- sending ---- */

const buttons = [...form.querySelectorAll<HTMLButtonElement>('button[type="submit"]')];
let busy = false;
function sending(on: boolean) {
  busy = on;
  for (const button of buttons) {
    button.setAttribute('aria-disabled', String(on));
    button.querySelector('span')!.textContent = on ? SEND.busy : SEND.button;
  }
}
const fail = (message: string) => (checked.draft ? checked.fail(message) : steps.fail(message));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  if (checked.draft ? checked.left().length : !steps.checkAll()) return;
  if (!bot) return void window.open(issue(), '_blank', 'noopener');
  spend();
  sending(true);
  const result = await send(form, answers, bot, saved);
  sending(false);
  if ('problem' in result) return fail(result.problem);
  sent = true;
  forget();
  const code = `${result.day.replaceAll('-', '')}-${saved.secret}`;
  void remember(answers, result.day, code);
  receipt(page, answers, code);
});

/** Without a backend a report is a GitHub issue. Headings and options match .github/ISSUE_TEMPLATE/report.yml, which the ingester reads. */
function issue(): string {
  const r = report(answers);
  const [channel, request] = [String(r.channel).replace('_', ' '), String(r.request)];
  const way = (JSON.parse(form.dataset.ways!) as Record<string, string>)[String(r.reached_by)] ?? '';
  const ratings = (JSON.parse(form.dataset.dimensions!) as [string, string][]).map(([id, label]): [string, unknown] => [`Rating: ${label}`, answers.read(`rating_${id}` as Field)]);
  const parts: [string, unknown][] = [
    ['Company', answers.companyName()], ['Request', request], ['Channel', channel], ['Automation share', r.ai_share],
    ['Reached a person', r.reached_human ? 'yes' : 'no'], ['Minutes to a person', r.minutes_to_human], ['How you reached a person', way],
    ['Outcome', r.outcome], ['Contacts', r.contacts], ...ratings, ['Date of contact', r.contacted_on],
    ['Time of contact', r.contacted_hour === null ? null : `${String(r.contacted_hour).padStart(2, '0')}:00`],
    ['Total minutes', r.total_minutes], ['Fees paid', r.cost_usd], ['What happened', r.comment],
  ];
  const body = parts.map(([heading, value]) => `### ${heading}\n\n${value ?? '' ? value : '_No response_'}\n`).join('\n');
  return `${form.dataset.repo}/issues/new?${new URLSearchParams({ title: `Report: ${answers.companyName()}, ${request} by ${channel}`, body })}`;
}
