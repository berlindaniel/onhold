/**
 * What happens to a comment before it is stored: invisible characters go, contact details are blanked, and
 * anything that may still name a person is held for a reviewer. Also the fingerprints used to find copies.
 *
 * The rules are patterns, not understanding. They miss things; corrections cover the rest.
 */

/** Control and invisible characters could hide text from a reviewer. */
export const clean = (text: string) => text.replace(/[\s\p{Cc}\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/gu, ' ').trim();

const REPLACE: [RegExp, string][] = [
  [/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, '[email]'],
  [/\b(?:https?:\/\/|www\.)\S+/gi, '[link]'],
  // phone, card and account numbers: seven or more digits, however spaced
  [/(?<![\w$])\+?\(?\d(?:[\s().-]{0,2}\d){6,}(?!\w)/g, '[number]'],
  // confirmation and record codes: six or more letters and digits mixed
  [/\b(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Za-z])(?:[A-Z0-9]{6,}|[A-Za-z0-9]{10,})\b/g, '[code]'],
];

/** Signs that something personal may be left. Held for a person to read. */
const UNSURE = [
  /\d{5,}/,
  /@/,
  /\b(?:my name is|named|called me by|social security|ssn|date of birth|passport|driver'?s licen[cs]e)\b/i,
  /\b(?:Mr|Mrs|Ms|Miss|Dr)\.? [A-Z][a-z]+/,
  /\b(?:spoke (?:to|with)|talked (?:to|with)|agent|rep|representative|supervisor|manager) (?!I\b|The\b)[A-Z][a-z]+/,
  /\b\d{1,5} [A-Z][a-z]+ (?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Lane|Ln|Court|Ct)\b/,
];

export function redact(text: string): { text: string; hold: boolean } {
  const blanked = REPLACE.reduce((out, [pattern, label]) => out.replace(pattern, label), text);
  return { text: blanked, hold: UNSURE.some((pattern) => pattern.test(blanked)) };
}

const DIGIT = '(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|hundred|double|triple)';
/** Told out loud, a phone number runs into the wait that follows it, so only the shapes of private numbers go. */
const SPOKEN: [RegExp, string][] = [
  [/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, '[email]'],
  [/\b[\w-]+(?: dot [\w-]+)* at [\w-]+ dot (?:com|net|org|edu|gov|co|io)\b/gi, '[email]'],
  [/\b[\w.-]+ at (?:gmail|yahoo|hotmail|outlook|icloud|aol|proton|protonmail|comcast|live|msn|me)\.(?:com|net|me)\b/gi, '[email]'],
  [/\b(?:https?:\/\/|www\.)\S+/gi, '[link]'],
  // cards, then social security numbers, then phones, then other grouped numbers, then anything long and unbroken
  [/(?<![\w$])(?:(?:\d{4}[\s-]){3}\d{4}|\d{4}[\s-]\d{6}[\s-]\d{5})(?!\w)/g, '[number]'],
  [/(?<![\w$])\d{3}[\s-]\d{2}[\s-]\d{4}(?!\w)/g, '[number]'],
  [/(?<![\w$])(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}(?!\w)/g, '[number]'],
  [/(?<![\w$])(?:\d{3}[\s-]\d{3}[\s-]\d{3}|\d{2,4}[\s-]\d{4}[\s-]\d{4}|\d{4}[\s-]\d{4}(?:[\s-]\d{2}(?!\s*(?:min|hour|dollar|buck|time|day)))?)(?!\w)/g, '[number]'],
  [/(?<![\w$])(?:\d[\s-]){6,}\d(?!\w)/g, '[number]'],
  [/(?<![\w$])\d{7,}(?!\w)/g, '[number]'],
  [new RegExp(`\\b(?:${DIGIT}[\\s-]+){6,}${DIGIT}\\b`, 'gi'), '[number]'],
  REPLACE.at(-1)!,
];
/** For a dictated story, before a model reads it. The comment made from it still goes through redact(). */
export const maskSpoken = (text: string) => SPOKEN.reduce((out, [pattern, label]) => out.replace(pattern, label), text);

/** Shorter comments are too alike by chance to say anything. */
const MIN_COPY_LENGTH = 30;
const BANDS = 8;
const ROWS = 4;

function fnv(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/**
 * `hash` matches the same words; `bands` (MinHash over five-letter runs) match mostly the same words: two comments
 * that share about 60% or more of their runs will usually share a band.
 */
export function fingerprint(text: string): { hash: string; bands: string[] } | null {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (words.length < MIN_COPY_LENGTH) return null;
  const least = new Array<number>(BANDS * ROWS).fill(0xffffffff);
  for (let i = 0; i + 5 <= words.length; i++) {
    const h = fnv(words.slice(i, i + 5));
    for (let p = 0; p < least.length; p++) {
      let x = Math.imul(h ^ Math.imul(p + 1, 0x9e3779b9), 0x85ebca6b);
      x = (x ^ (x >>> 13)) >>> 0;
      if (x < least[p]) least[p] = x;
    }
  }
  const bands = Array.from({ length: BANDS }, (_, b) => `${b}:${fnv(least.slice(b * ROWS, (b + 1) * ROWS).join(','))}`);
  return { hash: `${words.length}:${fnv(words)}:${fnv([...words].reverse().join(''))}`, bands };
}
