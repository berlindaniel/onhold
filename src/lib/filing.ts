/** How long it takes to file a report: an estimate until enough real ones have been timed (the jobs Worker's v1/filing.json). */
import { SHORT } from './ask.ts';

const OPTIONAL = ['comment', 'contacted_hour', 'total_minutes', 'cost_usd'];
/** The most questions the form asks before a report can be sent. */
export const questions = () => Object.keys(SHORT).filter((field) => !OPTIONAL.includes(field)).length;
/** "An ordinary stand-alone question", as Pew Research Center plans its online surveys (read 2026-12-26). */
export const SECONDS_EACH = 10;
export const SECONDS_SOURCE = 'https://www.pewresearch.org/decoded/2022/12/08/how-we-keep-our-online-surveys-from-running-too-long/';
/** Reports to time before their average replaces the estimate. */
export const MIN_TIMED = 10;

export interface Filing { reports: number; seconds: number }
const minutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));
export const estimate = () => minutes(questions() * SECONDS_EACH);
/** Minutes, on average. Null while the estimate stands. */
export const average = (timed: Filing | null) => (timed && timed.reports >= MIN_TIMED ? minutes(timed.seconds / timed.reports) : null);
