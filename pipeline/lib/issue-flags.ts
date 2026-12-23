/**
 * Signs of fake reporting among reports sent as GitHub issues. Pure functions, so they can be tested.
 * The thresholds match review_queue() in supabase/migrations, which does this for reports sent through the site.
 */
import type { Report } from '../schema.ts';

export interface IssueReport {
  number: number;
  author: string;
  slug: string;
  report: Report;
  published: boolean;
}
export interface IssueInfo { authorCreatedAt: string | null; lastEditedAt: string | null; now: string }

const DAY = 86_400_000;
const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY;
const received = (r: IssueReport) => r.report.receivedOn!;

function trigrams(text: string): Set<string> {
  const out = new Set<string>();
  for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    const padded = `  ${word} `;
    for (let i = 0; i + 3 <= padded.length; i++) out.add(padded.slice(i, i + 3));
  }
  return out;
}
/** Same measure as Postgres pg_trgm: shared trigrams over all trigrams. */
export function similarity(a: string, b: string): number {
  const x = trigrams(a);
  const y = trigrams(b);
  const shared = [...x].filter((t) => y.has(t)).length;
  return shared / (x.size + y.size - shared || 1);
}

/** 1 or 5 when every score given is that number, else null. */
function extreme({ report }: IssueReport): number | null {
  const given = Object.values(report.ratings).filter((v) => v !== null);
  return (given[0] === 1 || given[0] === 5) && given.every((v) => v === given[0]) ? given[0] : null;
}

/**
 * `stop`: must not be published. `look`: a maintainer has to take a closer look first.
 * `others` are all other readable reports sent as issues.
 */
export function issueFlags(own: IssueReport, others: IssueReport[], info: IssueInfo): { stop: string[]; look: string[] } {
  const stop: string[] = [];
  const look: string[] = [];
  const near = others.filter((o) => days(received(o), received(own)) <= 90);
  const company = near.filter((o) => o.slug === own.slug);
  const repeats = company.filter((o) => o.author === own.author && days(received(o), received(own)) <= 30);

  if (repeats.some((o) => o.published)) stop.push('published report by same account within 30 days');
  else if (repeats.length) look.push('several reports by same account within 30 days');

  // Someone may have changed the text after the maintainer read it.
  if (info.lastEditedAt && Date.parse(info.now) - Date.parse(info.lastEditedAt) < 10 * 60_000) stop.push('edited in last 10 minutes');

  if (!info.authorCreatedAt || days(info.authorCreatedAt, info.now) < 30) look.push('account newer than 30 days');

  const sameDay = company.filter((o) => received(o) === received(own)).length + 1;
  const before = company.filter((o) => o.published && received(o) < received(own) && days(received(o), received(own)) <= 28).length;
  if (sameDay >= Math.max(6, (3 * before) / 28)) look.push('burst');

  const text = own.report.text ?? '';
  if (text.length >= 30 && near.some((o) => (o.report.text ?? '').length >= 30 && similarity(text, o.report.text!) > 0.6)) look.push('copied comment');

  const score = extreme(own);
  if (score !== null && company.filter((o) => extreme(o) === score && days(received(o), received(own)) <= 7).length >= 2) look.push('identical extreme scores');

  return { stop, look };
}
