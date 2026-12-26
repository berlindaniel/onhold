/**
 * The hold clock: a wait that a visitor times while they are on the phone. No dependencies on the page, so the clock,
 * the report form and the tests share it.
 */
import type { DraftField } from '../../shared/draft.ts';

export interface Clock {
  /** slug and name; null when it was started away from a company's page */
  company: string | null;
  name: string | null;
  /** milliseconds; a phone that sleeps or a page that reloads changes nothing */
  from: number;
  to?: number;
  /** whether a person answered, once it has stopped */
  person?: boolean;
}

/** Average hourly earnings of everyone on a private US payroll. Update both together. */
export const HOURLY = { usd: 38.1, month: 'November 2026', url: 'https://www.bls.gov/news.release/empsit.nr0.htm' };
const MINUTE = 60_000;
const DAY = 1440 * MINUTE;

export const elapsed = (clock: Clock, now = Date.now()) => Math.max(0, (clock.to ?? now) - clock.from);
/** A clock nobody stopped is forgotten after a day: that is the longest wait a report can hold. */
export const stale = (clock: Clock, now = Date.now()) => now - clock.from > DAY;
/** "0:07", "12:40", "1:02:05" */
export function digits(ms: number): string {
  const all = Math.floor(ms / 1000);
  const [h, m, s] = [Math.floor(all / 3600), Math.floor(all / 60) % 60, all % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}
/** What that much of an average hour's pay comes to: "$8.04" */
export const worth = (ms: number) => ((ms / (60 * MINUTE)) * HOURLY.usd).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** What a stopped clock already answers on the report form. The day and the hour are the visitor's own. */
export function clockAnswers(clock: Clock): Partial<Record<DraftField, string | number | boolean>> {
  const start = new Date(clock.from);
  const day = new Date(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())).toISOString().slice(0, 10);
  const known = { channel: 'phone', contacted_on: day, contacted_hour: start.getHours() };
  if (clock.person === undefined) return known;
  if (!clock.person) return { ...known, reached_human: false };
  return { ...known, reached_human: true, minutes_to_human: Math.min(1440, Math.round(elapsed(clock) / MINUTE)) };
}
