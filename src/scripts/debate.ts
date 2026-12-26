/**
 * Runs the AI debate (Debate.astro). An answer is final: it is kept in this browser, counted once on the server, and shown
 * in the figure at once. The figures come from the jobs Worker and are read again every minute.
 */
import { botTest, type BotTest } from '../lib/bot-test.ts';
import { MIN_VOTES, count, history, path, withOwn, type Point, type VoteDays } from '../lib/poll.ts';
import { read } from './feed.ts';
import { keep, recall, whileSeen } from './kept.ts';

interface Given {
  answer: number;
  /** the vote's own id, so that sending it twice counts once */
  id: string;
  /** votes in the published file when this one was given: more than that, and this one is among them */
  seen: number;
  sent: boolean;
}
const given = recall<Record<string, Given>>('debate') ?? {};
let votes: Record<string, VoteDays> = {};
const today = () => new Date().toISOString().slice(0, 10);

/* ---- sending ---- */

let bot: BotTest | null = null;
let sending = false;
/** One at a time, since each needs a bot test of its own. What doesn't get through is sent again on the next visit. */
async function send(root: HTMLElement) {
  const { endpoint, sitekey } = root.dataset;
  if (!endpoint || !sitekey || sending) return;
  sending = true;
  bot ??= botTest(root.querySelector<HTMLElement>('[data-debate-bot]')!, sitekey, { quiet: true });
  try {
    for (let next; (next = Object.entries(given).find(([, vote]) => !vote.sent)); ) {
      const [topic, vote] = next;
      const token = await bot.ready();
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: vote.id, topic, first: vote.answer === 0, token }),
          keepalive: true,
          signal: AbortSignal.timeout(15_000),
        });
        if (!response.ok) break;
      } finally {
        bot.reset();
      }
      vote.sent = true;
      keep('debate', given);
    }
  } catch { /* no connection, or no bot test */ }
  sending = false;
}

/* ---- the cards ---- */

for (const root of document.querySelectorAll<HTMLElement>('[data-debate]')) {
  const topics = [...root.querySelectorAll<HTMLElement>('[data-topic]')];
  const on = root.querySelector<HTMLElement>('[data-on]');
  const tally = document.querySelector<HTMLElement>('[data-debate-count]');
  const idOf = (topic: HTMLElement) => topic.dataset.topic!;
  const lines = new Map<HTMLElement, Point[]>();

  /** The day under the pointer, or the last one. */
  function point(topic: HTMLElement, picked: number | null) {
    const line = lines.get(topic)!;
    const i = picked ?? line.length - 1;
    const { day, share, votes: so } = line[i];
    const part = (name: string) => topic.querySelector<HTMLElement>(`[data-${name}]`)!;
    part('share').textContent = share === null ? '' : `${Math.round(share)}%`;
    part('said').hidden = share === null;
    part('votes').textContent = line.at(-1)!.share === null ? `${so} of ${MIN_VOTES}` : so.toLocaleString('en-US');
    // days are counted in UTC, so the last one can carry tomorrow's date
    part('to').textContent = i === line.length - 1 ? 'Today' : day;
    part('dot').hidden = share === null;
    part('dot').style.left = `${(i / Math.max(1, line.length - 1)) * 100}%`;
    part('dot').style.top = `${100 - (share ?? 0)}%`;
    topic.dataset.picked = picked === null ? '' : String(i);
  }
  function show(topic: HTMLElement, fresh = false) {
    const own = given[idOf(topic)];
    topic.toggleAttribute('data-answered', Boolean(own));
    topic.toggleAttribute('data-fresh', fresh);
    if (on && topic.hasAttribute('data-current')) on.hidden = !own;
    if (tally) tally.textContent = `${topics.filter((t) => given[idOf(t)]).length} of ${topics.length} answered`;
    if (!own) return;
    for (const button of topic.querySelectorAll<HTMLButtonElement>('[data-answer]')) {
      const chosen = Number(button.dataset.answer) === own.answer;
      button.setAttribute('aria-pressed', String(chosen));
      button.disabled = true;
    }
    const published = votes[idOf(topic)] ?? [];
    const all = own.sent && count(published) > own.seen ? published : withOwn(published, own.answer === 0, today());
    const line = history(topic.dataset.survey ? Number(topic.dataset.survey) : null, all, today());
    lines.set(topic, line);
    topic.querySelector('[data-line]')!.setAttribute('d', path(line));
    topic.querySelector<HTMLElement>('[data-trend]')!.hidden = line.at(-1)!.share === null;
    // a day someone is looking at stays put while the figures refresh
    point(topic, topic.dataset.picked ? Math.min(Number(topic.dataset.picked), line.length - 1) : null);
  }

  for (const topic of topics) {
    show(topic);
    topic.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-answer]');
      if (!button || given[idOf(topic)]) return;
      given[idOf(topic)] = { answer: Number(button.dataset.answer), id: crypto.randomUUID(), seen: count(votes[idOf(topic)] ?? []), sent: false };
      keep('debate', given);
      show(topic, true);
      const result = topic.querySelector<HTMLElement>('[data-result]')!;
      result.focus({ preventScroll: true });
      void send(root);
    });
    const plot = topic.querySelector<HTMLElement>('[data-plot]')!;
    const last = () => lines.get(topic)!.length - 1;
    const follow = (event: PointerEvent) => {
      const box = plot.getBoundingClientRect();
      point(topic, Math.round(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * last()));
    };
    plot.addEventListener('pointermove', follow);
    plot.addEventListener('pointerdown', follow);
    plot.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') point(topic, null); });
    plot.addEventListener('blur', () => point(topic, null));
    plot.addEventListener('keydown', (event) => {
      const now = topic.dataset.picked ? Number(topic.dataset.picked) : last();
      const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: last() }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      point(topic, Math.min(last(), Math.max(0, next)));
      const { day, share } = lines.get(topic)![Number(topic.dataset.picked)];
      topic.querySelector('[data-say]')!.textContent = `${topic.querySelector('[data-to]')!.textContent === 'Today' ? 'Today' : day}: ${share === null ? 'no data' : `${Math.round(share)}%`}`;
    });
  }
  root.querySelector('[data-next]')?.addEventListener('click', () => {
    const at = topics.findIndex((topic) => topic.hasAttribute('data-current'));
    const later = [...topics.slice(at + 1), ...topics.slice(0, at + 1)];
    // unanswered ones first, then round again
    const next = later.find((topic) => !given[idOf(topic)]) ?? later[0];
    for (const topic of topics) topic.toggleAttribute('data-current', topic === next);
    show(next);
    const question = next.querySelector<HTMLElement>('.topic__question')!;
    question.tabIndex = -1;
    question.focus({ preventScroll: true });
  });

  if (root.dataset.live) whileSeen(60_000, async () => {
    const file = await read<Record<string, VoteDays>>(`${root.dataset.live}/v1/debate.json`);
    if (!file) return;
    votes = file;
    for (const topic of topics) if (given[idOf(topic)]) show(topic);
  });
  if (Object.values(given).some((vote) => !vote.sent)) void send(root);
}
