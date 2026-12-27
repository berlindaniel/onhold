/** Keeps the reports filed from this browser, for Your reports (src/pages/your-reports.astro). */
import { recent, type Filed } from '../lib/filed.ts';
import { codeSecret } from '../../shared/delete-code.ts';
import { sha256 } from '../../shared/message.ts';
import { keep, recall } from './kept.ts';
import type { Answers } from './report-answers.ts';

/** Reading the list also clears out what is too old. */
export function filed(): Filed[] {
  const all = recall<Filed[]>('reports');
  if (!Array.isArray(all)) return [];
  const list = recent(all);
  if (list.length < all.length) keep('reports', list.length ? list : null);
  return list;
}

/** The comment stays out: it may hold private details that the published one doesn't. */
export async function remember(answers: Answers, day: string, code: string) {
  const { read } = answers;
  const report = {
    key: await sha256(codeSecret(code)), day,
    company: read('company'), contacted_on: read('contacted_on'), request: read('request'), channel: read('channel'),
    reached_human: read('reached_human'), minutes_to_human: read('minutes_to_human'), outcome: read('outcome'), rating_overall: read('rating_overall'),
  } as Filed;
  keep('reports', [report, ...filed()]);
}
export async function forgetFiled(code: string) {
  const key = await sha256(codeSecret(code));
  const list = filed();
  if (list.some((r) => r.key === key)) keep('reports', list.filter((r) => r.key !== key));
}
