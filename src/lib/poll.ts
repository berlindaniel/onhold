/**
 * The share behind a question of the AI debate, day by day. It starts at the result of a published survey, and every
 * answer given on Onhold moves it, the newest the most. The files hold votes per day (the jobs Worker's v1/debate.json).
 */

/** The day Onhold went live: where every line begins. */
export const START = '2026-12-24';
/** The survey counts as this many answers, so that the first few on Onhold don't throw the figure around. */
export const SURVEY_WEIGHT = 100;
/** Days until an answer, or the survey, has dropped out. Its weight falls evenly until then. */
export const MAX_AGE = 270;
/** If less than this many answers are left that way, older ones fill the gap, the newest of them first. */
export const ENOUGH = 100;
/** A question without a survey needs this many answers before it shows a share. */
export const MIN_VOTES = 10;

/** [day, answers for the first choice, all answers], oldest first */
export type VoteDays = [day: string, first: number, total: number][];
export interface Point {
  day: string;
  /** percent for the first choice; null while there is nothing to go on */
  share: number | null;
  /** answers on Onhold up to and including this day */
  votes: number;
}

/** `first` of `total` answers, `age` days old. The oldest come first. */
interface Batch { first: number; total: number; age: number }

function share(batches: Batch[]): number {
  const kept = batches.map(({ total, age }) => total * Math.max(0, 1 - age / MAX_AGE));
  let gap = ENOUGH - kept.reduce((sum, n) => sum + n, 0);
  for (let i = batches.length - 1; i >= 0 && gap > 0; i--) {
    const more = Math.min(gap, batches[i].total - kept[i]);
    kept[i] += more;
    gap -= more;
  }
  const first = batches.reduce((sum, batch, i) => sum + kept[i] * (batch.first / batch.total), 0);
  return (first / kept.reduce((sum, n) => sum + n, 0)) * 100;
}

export function history(survey: number | null, votes: VoteDays, today: string): Point[] {
  const DAY = 86_400_000;
  // a visitor's own day can lie behind the server's
  const end = [START, today, votes.at(-1)?.[0] ?? START].sort().at(-1)!;
  const given = votes.filter(([, , total]) => total > 0).map(([day, first, total]) => ({ at: Date.parse(day), first, total }));
  if (survey !== null) given.unshift({ at: Date.parse(START), first: (survey / 100) * SURVEY_WEIGHT, total: SURVEY_WEIGHT });
  const points: Point[] = [];
  for (let at = Date.parse(START); at <= Date.parse(end); at += DAY) {
    const batches = given.filter((batch) => batch.at <= at).map((batch) => ({ ...batch, age: (at - batch.at) / DAY }));
    const count = batches.reduce((sum, { total }) => sum + total, 0) - (survey === null ? 0 : SURVEY_WEIGHT);
    points.push({ day: new Date(at).toISOString().slice(0, 10), share: survey === null && count < MIN_VOTES ? null : share(batches), votes: count });
  }
  return points;
}

/** The visitor's own answer, from the moment they give it until the published file holds it. */
export function withOwn(votes: VoteDays, first: boolean, today: string): VoteDays {
  const last = votes.at(-1);
  if (last && last[0] >= today) return [...votes.slice(0, -1), [last[0], last[1] + Number(first), last[2] + 1]];
  return [...votes, [today, Number(first), 1]];
}
export const count = (votes: VoteDays) => votes.reduce((sum, [, , total]) => sum + total, 0);

/** An SVG path over a 100 by 100 box. It breaks where there is no share yet. */
export function path(points: Point[]): string {
  const last = Math.max(1, points.length - 1);
  let pen = 'M';
  return points.map(({ share }, i) => {
    if (share === null) { pen = 'M'; return ''; }
    const step = `${pen}${((i / last) * 100).toFixed(2)} ${(100 - share).toFixed(2)}`;
    pen = 'L';
    return step;
  }).join('');
}
