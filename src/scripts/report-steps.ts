/**
 * The steps of the report form. One is open at a time, and a question appears when the one before it is answered.
 * After a told story every step is open at once, on one page (draft.ts).
 */
import { SHORT, WRONG, dayWords, waitWords } from '../lib/ask.ts';
import { OUTCOME } from '../lib/labels.ts';
import type { Field } from '../lib/ask.ts';
import type { Answers } from './report-answers.ts';
import type { Report } from '../../pipeline/schema.ts';

interface Stage { el: HTMLElement; head: HTMLButtonElement; body: HTMLElement; error: HTMLElement; next: HTMLElement | null; fields: Field[] }
export type Steps = ReturnType<typeof reportSteps>;

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const glide = (): ScrollBehavior => (calm.matches ? 'auto' : 'smooth');

export function reportSteps(form: HTMLFormElement, answers: Answers) {
  const stages = [...form.querySelectorAll<HTMLElement>('[data-stage]')].map((el): Stage => ({
    el,
    head: el.querySelector('[data-head]')!,
    body: el.querySelector('[data-body]')!,
    error: el.querySelector('[data-error]')!,
    next: el.querySelector('[data-next]'),
    fields: [...el.querySelectorAll<HTMLElement>('[data-ask]')].map((ask) => ask.dataset.ask as Field),
  }));
  const last = stages.length - 1;
  const openIn = (stage: Stage) => stage.fields.filter(answers.open);
  let at = 0;
  let reached = 0;
  let together = false;

  const stars = (field: Field) => { const value = answers.read(field); return value === null ? '' : `Overall ${value} of 5`; };
  /** The answers of a closed step, on one line. */
  const SUMMARY: (() => (string | false)[])[] = [
    () => [answers.companyName()],
    () => [answers.labelOf('request'), answers.labelOf('channel'), dayWords(String(answers.read('contacted_on')), 'short')],
    () => {
      const [person, share] = [answers.read('reached_human') === true, Number(answers.read('ai_share'))];
      return [person ? 'Reached a person' : 'No person', person && waitWords(Number(answers.read('minutes_to_human'))), share ? `${share}% bot` : 'No bot'];
    },
    () => [OUTCOME[answers.read('outcome') as Report['outcome']], stars('rating_overall')],
    () => [],
  ];

  function refresh() {
    stages.forEach((stage, i) => {
      let known = true;
      for (const field of stage.fields) {
        const ask = answers.asks.get(field)!;
        const skip = answers.skipped(field);
        ask.hidden = skip || (!together && !known);
        // the stars and the last question come as one set, so none of them waits for another
        if (!skip && !field.startsWith('rating_') && field !== 'recommend') known &&= !answers.open(field);
      }
      for (const group of stage.el.querySelectorAll<HTMLElement>('[data-with]')) group.hidden = !together && !known;
      const done = !openIn(stage).length;
      const folded = !together && done && i !== at && i < last;
      stage.head.toggleAttribute('data-passed', together ? done : folded);
      stage.head.disabled = !together && i > reached;
      stage.el.querySelector('[data-answer]')!.textContent = folded ? SUMMARY[i]().filter(Boolean).join('\u00a0· ') : '';
      stage.next?.setAttribute('aria-disabled', String(!done));
      if (done) stage.error.hidden = true;
    });
  }

  function open(stage: Stage, on: boolean) {
    stage.body.hidden = !on;
    stage.head.setAttribute('aria-expanded', String(on));
  }
  /** Opens one step and closes the rest. */
  function show(n: number, move = true) {
    at = n;
    reached = Math.max(reached, n);
    stages.forEach((stage, i) => {
      open(stage, i === n);
      if (i === n) stage.head.setAttribute('aria-current', 'step');
      else stage.head.removeAttribute('aria-current');
    });
    refresh();
    if (!move) return;
    stages[n].head.focus({ preventScroll: true });
    const { top, bottom } = stages[n].el.getBoundingClientRect();
    if (top < 0 || bottom > innerHeight) stages[n].el.scrollIntoView({ block: 'start', behavior: glide() });
  }

  function fail(message: string) {
    stages[at].error.textContent = message;
    stages[at].error.hidden = false;
  }
  /** Names what is missing or wrong in a step and goes there. True when nothing is. */
  function check(n: number): boolean {
    const gaps = openIn(stages[n]);
    if (!gaps.length) return true;
    if (at !== n) show(n);
    const wrong = gaps.map(answers.problem).find((problem) => problem !== null);
    fail(wrong ?? WRONG.needed(gaps.map((field) => SHORT[field])));
    goTo(wrong ? gaps.find((field) => answers.problem(field) === wrong)! : gaps[0]);
    return false;
  }
  /** On to the first step still open, or to the last when all are answered. */
  function advance() {
    if (!check(at)) return;
    const next = stages.findIndex((stage, i) => i < last && openIn(stage).length > 0);
    show(next < 0 ? last : next);
  }
  function goTo(field: Field) {
    const stage = stages.find((s) => s.fields.includes(field))!;
    if (stage.body.hidden) open(stage, true);
    const ask = answers.asks.get(field)!;
    ask.closest('details')?.setAttribute('open', '');
    answers.focus(field);
    ask.scrollIntoView({ block: 'center', behavior: glide() });
  }

  stages.forEach((stage, i) => {
    stage.head.addEventListener('click', () => {
      if (together) open(stage, Boolean(stage.body.hidden));
      else if (i !== at) show(i);
    });
    stage.next?.addEventListener('click', advance);
  });
  // Enter in a field moves on. Only the send button sends.
  form.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (!together && at < last) advance();
  });

  /** Brings a new question and the way on into view, without pushing away the answer just given. */
  let pause = 0;
  function follow(field: Field) {
    clearTimeout(pause);
    // while someone types, the page holds still
    pause = window.setTimeout(() => {
      const stage = stages[at];
      if (together || !stage.fields.includes(field) || at === last) return;
      const seen = visualViewport?.height ?? innerHeight;
      const below = (stage.next ?? stage.body).getBoundingClientRect().bottom + 24 - seen;
      const room = answers.asks.get(field)!.getBoundingClientRect().top - 16;
      if (below > 0 && room > 0) scrollBy({ top: Math.min(below, room), behavior: glide() });
    }, document.activeElement?.matches('input[type="number"], input[type="date"]') ? 700 : 60);
  }
  /** Steps that have moved on by themselves. Someone who comes back to change an answer decides when they are done. */
  const passed = new Set<number>();
  let tapped = 0;
  form.addEventListener('pointerup', () => { tapped = Date.now(); });
  /**
   * The last answer of a step is also the way on. Only a tap on a choice counts: arrow keys pass over choices, a slider
   * is dragged past the answer, and a number may not be finished.
   */
  function moveOn(field: Field): boolean {
    const choice = answers.asks.get(field)!.querySelector('input[type="radio"]') !== null;
    const quick = field === 'company' || (choice && Date.now() - tapped < 500);
    if (together || at === last || at < reached || passed.has(at) || !quick || openIn(stages[at]).length) return false;
    const from = at;
    passed.add(from);
    if (field === 'company') advance();
    // long enough to see the answer land
    else setTimeout(() => { if (at === from && !together) advance(); }, 380);
    return true;
  }
  answers.onChange((field) => {
    refresh();
    if (field && !moveOn(field)) follow(field);
  });

  return {
    refresh, fail, goTo,
    /** The first question that stops the report, step by step. True when there is none. */
    checkAll: () => stages.every((_, i) => check(i)),
    /** To the first step with something open. */
    begin: () => { const first = stages.findIndex((stage, i) => i === last || openIn(stage).length > 0); show(first, false); },
    /** Every step open on one page, or back to one at a time. */
    openAll(on: boolean) {
      together = on;
      form.toggleAttribute('data-together', on);
      if (!on) return this.begin();
      reached = last;
      for (const stage of stages) {
        open(stage, true);
        stage.head.removeAttribute('aria-current');
      }
      refresh();
    },
  };
}
