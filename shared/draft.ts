/**
 * A told story turned into report answers: what the form sends, what the model may answer, and the check between them.
 *
 * The model only points at things. Every answer has to quote the story, and an answer whose words are not there is
 * dropped. The comment is put together from passages of the story, so no sentence of it was written by a machine.
 */
import { z } from 'zod';
import { clean, maskSpoken } from './comment.ts';
import { COMMENT_MAX, SentReport } from './report.ts';
import { canBeDate, canBeHour, canBeMinutes, numbersIn } from './spoken.ts';

/** About six minutes of talking. */
export const STORY_MAX = 5000;
export const STORY_MIN_WORDS = 8;

export const DraftRequest = z.object({
  story: z.string().max(STORY_MAX),
  /** the visitor's own date: "yesterday" depends on it */
  today: SentReport.shape.contacted_on,
  token: z.string().max(2048),
});

/** The parts of a report a story can answer. The comment travels on its own, and nobody guesses whether someone would recommend a company. */
export const DRAFT_FIELDS = SentReport.omit({ comment: true, recommend: true }).keyof().options;
export type DraftField = (typeof DRAFT_FIELDS)[number];

/** What the model returns. A list and not an object, so a thing that was never said is simply not in it. */
export const ModelDraft = z.object({
  answers: z.array(z.object({
    field: z.enum(DRAFT_FIELDS as [DraftField, ...DraftField[]]),
    value: z.string().describe('The id, number, date, or yes or no'),
    said: z.string().describe('The exact words of the story that show it'),
    stated: z.boolean().describe('true: they said it outright. false: worked out from what they said'),
  })),
  not_listed: z.string().describe('Name of the company as typed in the story if it is not on the list, else empty'),
  comment: z.array(z.string()).describe('Passages copied from the story, in order'),
});
export type ModelDraft = z.infer<typeof ModelDraft>;

export interface DraftAnswer {
  field: DraftField;
  value: string | number | boolean;
  /** the visitor's words it rests on */
  said: string;
  /** worked out, not said outright: the form asks the visitor to look at it */
  guess: boolean;
}
export interface Draft {
  answers: DraftAnswer[];
  comment: string | null;
  /** words in the comment that may be someone's name, for the visitor to take out */
  names: string[];
  /** a company we do not cover, in the visitor's words */
  notListed: string | null;
}

/** "ER" in capitals is a hospital. */
const FILLER = /(?<![\p{L}'’-])(?:[Uu]+m+|[Uu]+h+|e+r+m*|[Hh]+m+)(?![\p{L}'’-])[,.]?/gu;
/** Before the model sees it: no invisible characters, no ums, no contact details, nothing that looks like a tag. */
export const tidy = (story: string) => clean(maskSpoken(clean(story)).replace(/[<>]/g, ' ').replace(FILLER, ' '));

/** Only the words count when a quote is looked up. Capitals and punctuation come and go in dictation. */
const words = (text: string) => ` ${text.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}']+/gu, ' ').replace(/(?<= )'+|'+(?= )/g, '').trim()} `;
export const wordCount = (text: string) => words(text).trim().split(' ').filter(Boolean).length;
const NEGATED = / (?:not|never|no|nobody|none|neither|nor|without|hardly|barely|cannot|cant|(?:did|do|does|wo|would|could|is|was|were|has|had|have)nt|\S+n't)(?: (?:really|even|actually|ever|exactly|quite|fully|always))? $/;
/** What people say right after getting it wrong. The answer before it is not the answer. */
const CORRECTED = /^ (?:no wait|wait no|no sorry|no actually|sorry|i mean|scratch that|or rather|make that) /;

const NUMBERS = new Set<DraftField>(['contacted_hour', 'ai_share', 'minutes_to_human', 'contacts', 'total_minutes', 'cost_usd']);
const isRating = (field: DraftField) => field.startsWith('rating_');

function read(field: DraftField, value: string): string | number | boolean | null {
  if (field === 'reached_human') return value === 'yes' ? true : value === 'no' ? false : null;
  if (!NUMBERS.has(field) && !isRating(field)) return value;
  return /^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : null;
}

/** Whether the quote can mean the value. Only what can be read without a model: numbers and days. */
function fits(field: DraftField, value: string | number | boolean, said: string, today: string): boolean {
  if (field === 'contacted_on') return canBeDate(String(value), said, today);
  if (field === 'contacted_hour') return canBeHour(Number(value), said);
  if (field === 'minutes_to_human' || field === 'total_minutes') return canBeMinutes(Number(value), said);
  if (field === 'contacts' || field === 'cost_usd') return numbersIn(said).includes(Number(value));
  return true;
}

/** Stars and shares decide the scores, so they count as said only when the number itself was. The rest waits for a tap. */
const saidNumber = (field: DraftField, value: string | number | boolean, said: string) =>
  !(isRating(field) || field === 'ai_share') || numbersIn(said).some((n) => n === value || (field === 'ai_share' && n * 100 === value));

/** Words that open a sentence or are always capital. Anything else with a capital may be a name. */
const COMMON = new Set(`i i'm i've i'd i'll the a an they they're it it's he she we you my their this that these those there then so and but or when after before
  because if while once first finally eventually nobody someone everyone no not never yes ok okay well anyway now today yesterday tomorrow last next still
  even just only also as at in on for from with to by about what who why how which where all both some every each one two three called waited got had
  ai us usa tv app pin id faq fyi hours minutes customer service monday tuesday wednesday thursday friday saturday sunday january february march april may
  june july august september october november december christmas thanksgiving eastern central mountain pacific please thank thanks don't didn't was is number email link code`.split(/\s+/));
/** Capitals in the story that belong to no company and no ordinary word, and stand in the comment. */
function maybeNames(comment: string | null, story: string, companyNames: readonly string[]): string[] {
  if (!comment) return [];
  const known = new Set(words(companyNames.join(' ')).trim().split(' '));
  const shown = words(comment);
  const caps = [...new Set(story.match(/(?<![\p{L}'’])\p{Lu}[\p{L}'’]*\p{L}(?!\p{L})/gu) ?? [])];
  const loud = (word: string) => word === word.toUpperCase();
  // someone who shouts is not naming people
  const shouting = caps.filter((word) => loud(word) && word.length > 3).length > 3;
  return caps.filter((word) => {
    if (loud(word) && (shouting || word.length <= 3)) return false;
    const key = words(word).trim();
    return key && !COMMON.has(key) && !known.has(key) && !known.has(key.replace(/'s$/, '')) && shown.includes(` ${key} `);
  });
}

/** Joins passages into a comment. Null when any rule leaves nothing. */
function comment(passages: string[], story: string): string | null {
  const told = words(story);
  const kept: { at: number; end: number; text: string }[] = [];
  for (const passage of passages) {
    const key = words(passage);
    const at = told.indexOf(key);
    if (at < 0 || wordCount(passage) < 3) continue;
    // "I did not | get a refund": a passage may not leave its "not" behind
    if (NEGATED.test(told.slice(0, at + 1))) continue;
    const end = at + key.length;
    if (kept.some((other) => at < other.end - 1 && end - 1 > other.at)) continue;
    const text = clean(passage.replace(/[^\p{L}\p{N}\s.,;:'’"!?$%&*()/-]/gu, ' ')).replace(/^[\s.,;:-]+|[\s,;:-]+$/g, '');
    kept.push({ at, end, text: `${text[0].toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}` });
  }
  kept.sort((a, b) => a.at - b.at);
  let out = '';
  for (const { text } of kept) {
    if (out.length + text.length + 1 > COMMENT_MAX) break;
    out += `${out && ' '}${text}`;
  }
  return out || null;
}

/** Keeps what the story bears out. `story` is the tidied one the model read, `companies` are names by id. */
export function settle(model: ModelDraft, story: string, companies: ReadonlyMap<string, string>, today: string): Draft {
  const told = words(story);
  /** In the story, without a "not" cut off its front or a "no wait" following it, at one place at least. */
  const heard = (quote: string) => {
    const key = words(quote);
    if (!key.trim()) return false;
    for (let at = told.indexOf(key); at >= 0; at = told.indexOf(key, at + 1)) {
      if (!NEGATED.test(told.slice(0, at + 1)) && !CORRECTED.test(told.slice(at + key.length - 1))) return true;
    }
    return false;
  };
  const found = new Map<DraftField, DraftAnswer>();
  for (const { field, value, said, stated } of model.answers) {
    if (!heard(said)) continue;
    const parsed = SentReport.shape[field].safeParse(read(field, value.trim()));
    if (!parsed.success || parsed.data === null) continue;
    if (field === 'company' && !companies.has(String(parsed.data))) continue;
    if (!fits(field, parsed.data, said, today)) continue;
    if (field === 'contacted_on' && (String(parsed.data) > today || Date.parse(today) - Date.parse(String(parsed.data)) > 364 * 86_400_000)) continue;
    found.set(field, { field, value: parsed.data, said: said.trim(), guess: !stated || !saidNumber(field, parsed.data, said) });
  }
  const value = (field: DraftField) => found.get(field)?.value;
  // Answers that only mean something next to another one.
  // "picked up" alone does not say that nothing came first
  if (found.get('reached_by')?.guess && value('reached_by') === 'answered') found.delete('reached_by');
  if (value('reached_human') !== true) for (const field of ['minutes_to_human', 'reached_by', 'rating_people'] as const) found.delete(field);
  if (value('ai_share') === 0) found.delete('rating_automation');
  if (Number(value('minutes_to_human') ?? 0) > Number(value('total_minutes') ?? Infinity)) found.delete('total_minutes');
  if (value('ai_share') === 0 && value('reached_human') === false) found.delete('ai_share');
  const picked = comment(model.comment, story);
  const notListed = !found.has('company') && heard(model.not_listed) ? model.not_listed.trim().slice(0, 60) : null;
  return {
    answers: DRAFT_FIELDS.flatMap((field) => found.get(field) ?? []),
    comment: picked,
    names: maybeNames(picked, story, [...companies.values(), notListed ?? '']),
    notListed,
  };
}
