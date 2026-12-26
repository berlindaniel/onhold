/** A report being filled in, kept in this tab only, so that a reload loses nothing. Gone once it is sent or the tab is closed. */
import type { Draft } from '../../shared/draft.ts';
import type { Field } from '../lib/ask.ts';
import type { Value } from './report-answers.ts';

const KEY = 'onhold:report';
export interface Saved {
  /** One id and delete code per report, so that a retry after a lost answer stores it once, also after a reload. */
  id: string;
  secret: string;
  /** null: the story gave an answer and the visitor took it out */
  answers: Partial<Record<Field, Value | null>>;
  comment: { text: string; post: string | null; undecided: boolean };
  story: string;
  /** the story the draft was made from, which may have been edited since */
  told: string;
  draft: Draft | null;
  /** milliseconds spent on the form */
  spent: number;
}

export function load(): Saved | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved | null;
  } catch {
    return null;
  }
}
export function save(saved: Saved) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(saved));
  } catch { /* storage is off or full: the form works without it */ }
}
export function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch { /* nothing was kept */ }
}
export const fresh = (): Saved => ({
  id: crypto.randomUUID(),
  secret: [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join(''),
  answers: {}, comment: { text: '', post: null, undecided: false }, story: '', told: '', draft: null, spent: 0,
});
