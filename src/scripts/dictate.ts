/**
 * The browser's speech recognition, made to behave the same everywhere. It hands over all the words heard so far each
 * time, never a piece to add, because Android sends the same phrase again and again as it grows.
 */
import type { Trouble } from '../lib/ask.ts';

interface Heard { readonly isFinal: boolean; readonly length: number; readonly [index: number]: { readonly transcript: string } }
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { readonly results: ArrayLike<Heard> }) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type Maker = new () => Recognition;

interface Listener {
  /** everything heard since start() */
  heard(text: string): void;
  listening(on: boolean): void;
  trouble(kind: Trouble | null): void;
}
export interface Dictation {
  readonly on: boolean;
  start(): void;
  /** Lets the last words come in. */
  stop(): void;
  /** Drops whatever is still to come. */
  drop(): void;
}

/** Nothing heard by then: say so. The recording goes on. */
const QUIET_MS = 6000;
const END_MS = 2000;
/** Restarts in a row that brought nothing. More than this is a browser that has given up. */
const MAX_EMPTY = 4;
const FATAL: Record<string, Trouble> = { 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', 'audio-capture': 'missing' };

/** Joins what was heard. On Android a phrase that starts with the one before it is that same phrase, longer. */
export function join(results: ArrayLike<Heard>, repeats: boolean): string {
  const parts: string[] = [];
  for (const result of Array.from(results)) {
    const text = result[0].transcript.trim();
    if (!text) continue;
    const before = parts.at(-1);
    if (repeats && before !== undefined && text.toLowerCase().startsWith(before.toLowerCase())) parts[parts.length - 1] = text;
    else parts.push(text);
  }
  return parts.join(' ');
}

/** Null when the browser has no speech recognition. */
export function dictation(listener: Listener): Dictation | null {
  const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
  const Speech = SpeechRecognition ?? webkitSpeechRecognition;
  if (!Speech) return null;
  const android = /android/i.test(navigator.userAgent);
  // iPads call themselves Macs. WebKit bug 321436: a second recording there can stay deaf for up to 90 seconds.
  const ios = /iP(?:hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  let speech: Recognition | null = null;
  let wanted = false;
  /** words from the recordings before this one, joined by quiet restarts */
  let earlier = '';
  let current = '';
  let empty = 0;
  let quiet = 0;

  function end() {
    speech = null;
    wanted = false;
    clearTimeout(quiet);
    listener.listening(false);
  }
  function record() {
    const own = new Speech!();
    speech = own;
    current = '';
    own.lang = navigator.language.startsWith('en') ? navigator.language : 'en-US';
    own.continuous = true;
    own.interimResults = true;
    own.onresult = ({ results }) => {
      if (speech !== own) return;
      const text = join(results, android);
      if (!text) return;
      current = text;
      empty = 0;
      clearTimeout(quiet);
      listener.trouble(null);
      listener.heard([earlier, current].filter(Boolean).join(' '));
    };
    own.onerror = ({ error }) => {
      if (speech !== own || error === 'aborted') return;
      // a pause is not a failure once something was said
      if (error === 'no-speech' && (earlier || current)) return;
      wanted = false;
      listener.trouble(FATAL[error] ?? (error === 'no-speech' ? 'silent' : 'cut'));
    };
    own.onend = () => {
      if (speech !== own) return;
      if (!current) empty += 1;
      earlier = [earlier, current].filter(Boolean).join(' ');
      if (wanted && ios) listener.trouble('ended');
      if (!wanted || ios) return end();
      if (empty > MAX_EMPTY) {
        listener.trouble(earlier ? 'cut' : 'silent');
        return end();
      }
      record();
    };
    try {
      own.start();
    } catch {
      listener.trouble('cut');
      end();
    }
  }

  const stop = () => {
    const own = speech;
    if (!own) return;
    wanted = false;
    clearTimeout(quiet);
    own.stop();
    // some browsers never say they stopped
    setTimeout(() => { if (speech === own) end(); }, END_MS);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  addEventListener('pagehide', stop);

  return {
    get on() { return speech !== null; },
    start() {
      if (speech) return;
      wanted = true;
      earlier = '';
      empty = 0;
      listener.trouble(null);
      listener.listening(true);
      quiet = window.setTimeout(() => listener.trouble('waiting'), QUIET_MS);
      record();
    },
    stop,
    drop() {
      const own = speech;
      if (!own) return;
      end();
      own.abort();
    },
  };
}
