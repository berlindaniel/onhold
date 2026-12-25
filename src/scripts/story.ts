/** The box where the visitor tells what happened, typed or spoken. The text box is the thing itself; the microphone only fills it. */
import { STORY, TROUBLE, UNREAD_OTHER } from '../lib/ask.ts';
import type { BotTest } from '../lib/bot-test.ts';
import { dictation, type Dictation } from './dictate.ts';
import { askForDraft, type Draft } from './draft.ts';

interface Hooks {
  /** a draft came back; `told` is the story it was made from */
  drafted(draft: Draft, told: string): void;
  changed(): void;
}

export function storyBox(box: HTMLElement, bot: BotTest, { drafted, changed }: Hooks) {
  const find = <T extends HTMLElement>(name: string) => box.querySelector<T>(`[data-story-${name}]`)!;
  const [text, mic, fill, status, trouble] = [find<HTMLTextAreaElement>('text'), find<HTMLButtonElement>('mic'), find<HTMLButtonElement>('fill'), find('status'), find('trouble')];
  const [max, least] = [Number(box.dataset.max), Number(box.dataset.least)];
  let busy = false;
  let off = false;

  const wordCount = () => text.value.match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu)?.length ?? 0;
  const say = (message: string | null) => { trouble.textContent = message ?? ''; trouble.hidden = !message; };
  function refresh() {
    const enough = wordCount() >= least;
    fill.hidden = off || (!mic.hidden && !text.value.trim());
    fill.setAttribute('aria-disabled', String(!enough || busy));
    // one yellow button at a time: talk first, then fill in
    const main = !mic.hidden && !enough ? mic : fill;
    for (const button of [mic, fill]) {
      button.classList.toggle('btn--call', button === main && !voice?.on);
      button.classList.toggle('btn--quiet', button !== main || !!voice?.on);
    }
  }

  /** what the box held when the recording began */
  let before = '';
  const voice: Dictation | null = dictation({
    heard(spoken) {
      text.value = `${before}${before && !/\s$/.test(before) ? ' ' : ''}${spoken}`;
      text.scrollTop = text.scrollHeight;
      if (text.value.length > max) {
        voice!.stop();
        say(STORY.long);
      }
      refresh();
      changed();
    },
    listening(on) {
      mic.toggleAttribute('data-on', on);
      mic.querySelector('span')!.textContent = on ? STORY.stop : STORY.start;
      status.textContent = on ? STORY.listening : '';
      refresh();
    },
    trouble: (kind) => say(kind && TROUBLE[kind]),
  });
  mic.hidden = !voice;
  mic.addEventListener('click', () => {
    if (!voice || busy) return;
    if (voice.on) return voice.stop();
    before = text.value;
    voice.start();
  });

  text.addEventListener('input', () => {
    // late words would land on top of what is being typed
    if (voice?.on) {
      voice.drop();
      status.textContent = TROUBLE.typed;
    }
    say(text.value.length > max ? STORY.long : null);
    refresh();
    changed();
  });

  async function read() {
    if (busy) return;
    voice?.drop();
    const told = text.value.trim();
    if (wordCount() < least) return void (say(STORY.short), text.focus());
    if (told.length > max) return void (say(STORY.long), text.focus());
    busy = true;
    text.readOnly = true;
    say(null);
    status.textContent = STORY.busy;
    refresh();
    let problem: string | null = null;
    try {
      const token = await bot.ready();
      const answer = await askForDraft(box.dataset.endpoint!, told, token);
      bot.reset();
      if ('problem' in answer) {
        problem = answer.problem;
        off ||= answer.off;
      } else if (!answer.draft.answers.length && !answer.draft.notListed) problem = STORY.nothing;
      else {
        drafted(answer.draft, told);
        done(true);
      }
    } catch {
      problem = UNREAD_OTHER;
    }
    busy = false;
    text.readOnly = false;
    status.textContent = '';
    say(problem);
    refresh();
    // the button is gone when there is no use trying again
    if (off && problem) text.focus();
  }
  fill.addEventListener('click', () => void read());

  /** After a draft the box folds to a heading, with a way back to the story. */
  function done(on: boolean, move = true) {
    box.toggleAttribute('data-done', on);
    find('ask').hidden = on;
    find('done').hidden = !on;
    if (!move) return;
    const target = on ? find('done-title') : text;
    target.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'start' });
  }
  find('again').addEventListener('click', () => done(false));

  refresh();
  return {
    get text() { return text.value; },
    set text(value: string) { text.value = value; refresh(); },
    done,
  };
}
