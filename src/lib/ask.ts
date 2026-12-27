/**
 * Every word of the report form, for the page and its scripts. The words for an outcome are in labels.ts, shared with the charts.
 * A field has the name of its database column, so a told story, the form and the report agree without a table between them.
 */
import type { RatingDimension, ReachedBy, Report } from '../../pipeline/schema.ts';
import type { DraftField } from '../../shared/draft.ts';

export type Field = DraftField | 'comment' | 'recommend';
export type RatingField = `rating_${RatingDimension}`;

export const STEPS = [
  { id: 'company', title: 'Which company did you contact?' },
  { id: 'problem', title: 'What did you need help with?' },
  { id: 'who', title: 'Who helped you?' },
  { id: 'went', title: 'How did it go?' },
  { id: 'send', title: 'What should other customers know?' },
] as const;

/** The question, and a hint where the question alone leaves a doubt. */
export const ASK = {
  company: { label: 'Company' },
  request: { label: 'What was it about?' },
  channel: { label: 'How did you contact them?' },
  contacted_on: { label: 'When did you contact them?' },
  reached_human: { label: 'Did you reach a real person?' },
  minutes_to_human: { label: 'How long did it take to reach a person?' },
  ai_share: { label: 'How much of it was a bot or a menu?', hint: 'Don’t count time on hold.' },
  reached_by: { label: 'How did you reach the person?' },
  outcome: { label: 'Did your problem get fixed?' },
  contacts: { label: 'How many times did you have to contact them?' },
  recommend: { label: 'How likely are you to recommend them to a friend?' },
  comment: { label: 'Your comment' },
  contacted_hour: { label: 'What time did you contact them?' },
  total_minutes: { label: 'Total time you spent (minutes)' },
  cost_usd: { label: 'Fees they charged you (USD)' },
} as const;

/** The same questions in a few words, for "Still need" and the bar under a told report. */
export const SHORT: Record<Field, string> = {
  company: 'the company', request: 'what it was about', channel: 'how you contacted them', contacted_on: 'the date',
  reached_human: 'whether you reached a person', minutes_to_human: 'your wait', ai_share: 'how much was a bot', reached_by: 'how you reached a person',
  outcome: 'whether it got fixed', contacts: 'how many times you contacted them', rating_people: 'your rating of the person', rating_automation: 'your rating of the bot',
  rating_access: 'your rating for getting through', rating_speed: 'your rating for speed', rating_resolution: 'your rating for the result', rating_overall: 'your overall rating',
  recommend: 'how likely you are to recommend them', comment: 'your comment', contacted_hour: 'the time', total_minutes: 'your total time', cost_usd: 'the fees',
};

export const REQUESTS: Record<Report['request'], string> = {
  refund: 'Refund', change: 'Change something', cancel: 'Cancel', billing: 'Bill I didn’t expect',
  dispute: 'Fight a charge or claim', technical: 'Something broke', other: 'Something else',
};
export const CHANNELS: Record<Report['channel'], string> = {
  phone: 'Phone', chat: 'Chat', app: 'Website or app', sms: 'Text message', social: 'Social media', email: 'Email', in_person: 'In person',
};
export const DAYS = { today: 'Today', yesterday: 'Yesterday', other: 'Another day' } as const;
export const WAYS: Record<ReachedBy, string> = {
  answered: 'They just picked up', asked: 'I asked for a person', key: 'I pressed a key', callback: 'They called me back',
  handed: 'The bot passed me on', other: 'Another way',
};
export const OUTCOMES: Record<Report['outcome'], string> = { resolved: 'Yes', partial: 'Partly', unresolved: 'No' };
/** Waits to tap, in minutes. The two fields beside them take any other. */
export const WAITS: [number, string][] = [[0, 'No wait'], [5, '5 min'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [120, '2 hours']];
export const DAY_OR_MORE = 'A day or more (we count it as 24 hours)';

/** What each number of stars means. The person and the bot share their words, so the two can be compared. */
const HELP = ['No help', 'Barely helped', 'Okay', 'Helped', 'Great help'] as const;
export const STARS: Record<RatingField, { label: string; ask: string; words: readonly string[] }> = {
  rating_people: { label: 'The person', ask: 'How much did they help?', words: HELP },
  rating_automation: { label: 'The bot or menu', ask: 'How much did it help?', words: HELP },
  rating_access: { label: 'Getting through', ask: 'How easy was it to reach the right place?', words: ['Nearly impossible', 'Hard', 'Okay', 'Easy', 'Straight through'] },
  rating_speed: { label: 'Speed', ask: 'How did you feel about the wait?', words: ['Painful', 'Slow', 'Okay', 'Quick', 'Right away'] },
  rating_resolution: { label: 'Result', ask: 'Did you get what you asked for?', words: ['Nothing', 'Not much', 'Some of it', 'Most of it', 'All of it'] },
  rating_overall: { label: 'Overall', ask: 'How was it from start to finish?', words: ['Awful', 'Bad', 'Okay', 'Good', 'Great'] },
};
/** The two ends of the scale from 0 to 10, as NPS words them. */
export const LIKELY = ['Not at all likely', 'Extremely likely'] as const;
export const DUEL = {
  bot: 'You only need to rate the bot.',
  person: 'You only need to rate the person.',
  none: 'There’s nothing to rate here.',
};

export const shareWords = (share: number) => (share === 0 ? 'None of it' : share === 100 ? 'All of it' : `About ${share}% bot`);
export function waitWords(minutes: number): string {
  if (minutes >= 1440) return 'A day or more';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? '' : 's'}` : '');
  return [part(hours, 'hour'), part(rest, 'minute')].filter(Boolean).join(' ') || 'No wait';
}
/** "Tuesday, December 22". The date alone, whatever the visitor's time zone. */
export const dayWords = (date: string, style: 'long' | 'short' = 'long') =>
  new Intl.DateTimeFormat('en-US', { weekday: style, month: style, day: 'numeric', timeZone: 'UTC' }).format(Date.parse(date));

/** Beside the bar over the form. Nothing until a handful is left. */
export const LEFT = (open: number) => (open === 0 ? 'Ready to send' : open <= 6 ? `${open} ${open === 1 ? 'question' : 'questions'} left` : '');

/** What is wrong with an answer. */
export const WRONG = {
  needed: (names: string[]) => `Please answer these first: ${names.join(', ')}.`,
  future: 'That date is in the future. Please choose an earlier one.',
  old: 'We only accept reports about the last year. Please choose a later date.',
  wait: 'Please enter a wait of up to 24 hours. If it was longer, choose “A day or more.”',
  whole: 'Please round it to a whole minute.',
  contacts: 'Please enter a number from 1 to 50.',
  comment: (max: number) => `Your comment is longer than ${max} characters. Please shorten it a little.`,
  amount: 'That number looks too high or too low. Please check it for an extra digit.',
};
/** What went wrong with sending, by the Worker's answer. */
export const REFUSED: Record<number, string> = {
  400: 'We couldn’t accept this report. Please reload the page and send it again. Your answers will still be here.',
  403: 'The check that you’re a person didn’t go through. Please try once more.',
  429: 'We’ve received too many reports from your connection at once. Please wait a minute and send it again.',
};
/** On the receipt: everything sent from this browser. Waits that never reached a person have no length. */
export const TOTAL = (reports: number, minutes: number) =>
  `You’ve sent ${reports} ${reports === 1 ? 'report' : 'reports'}${minutes ? ` and waited ${waitWords(minutes)}` : ''}.`;
export const SEND = {
  button: 'Send my report',
  busy: 'Sending your report',
  broke: 'Something broke on our end and your report didn’t go through. Your answers are still here. Please try again in a few minutes.',
  dropped: 'The connection dropped, so we can’t tell whether your report arrived. Please send it again. It won’t be counted twice.',
  check: 'The check that you’re a person didn’t finish. Please try once more.',
  checkGone: 'The check that you’re a person didn’t load. If you use an ad blocker, turn it off here and reload the page. Your answers will still be here.',
};

export const STORY = {
  title: 'Describe what happened',
  hint: 'Tell us the company, your goal, how long it took, and how it ended.',
  start: 'Start talking',
  stop: 'Stop',
  listening: 'We’re listening.',
  fill: 'Fill in my report',
  busy: 'We’re reading your story.',
  voice: 'If you use the microphone, your browser turns your voice into text, and some browsers send the audio to their maker to do it. We only get the text, and we don’t keep it. The AI that reads it is an outside service, which normally deletes it within 30 days.',
  skip: 'I’d rather fill it in myself',
  short: 'We need a little more to go on. Which company was it, and what happened?',
  long: 'Your story is longer than we can read at once. Please shorten it a little.',
  nothing: 'We couldn’t find any answers in your story. Please add which company it was, how long it took and how it ended.',
  done: 'Please check your answers',
  doneHint: 'Striped answers are our best guesses. Tap to confirm or change them.',
  again: 'Change my story',
} as const;
/** Why the microphone stopped or never started. */
export const TROUBLE = {
  blocked: 'Your browser is blocking the microphone. Allow it in your browser’s settings, or type your story here.',
  missing: 'We can’t find a microphone. Connect one, or type your story here.',
  silent: 'We didn’t hear anything. Please try again, or type your story here.',
  waiting: 'We haven’t heard anything yet. If that doesn’t change, try the microphone on your keyboard instead.',
  cut: 'We lost the microphone. Everything you’ve said so far is still here.',
  ended: 'Your phone stopped listening. Tap “Start talking” to add more.',
  typed: 'We stopped listening while you type.',
} as const;
export type Trouble = keyof typeof TROUBLE;
/** What went wrong with reading the story. */
export const UNREAD: Record<number, string> = {
  400: STORY.short,
  403: 'The check that you’re a person didn’t go through. Please try once more, or fill in the form below.',
  429: 'You’ve tried this several times in a row. Please wait a minute, or fill in the form below.',
};
export const UNREAD_OTHER = 'We couldn’t fill in the form this time. Your story is still here, and you can fill in the form yourself below.';

export const HEARD = {
  said: 'You said',
  guess: 'We guessed this from',
  blank: 'You didn’t mention this.',
  yes: (value: string) => `Yes, ${value}`,
  optional: 'This one is optional.',
  post: { yes: 'Post this comment', no: 'Leave it out' },
  comment: 'These are your own sentences. You can edit them.',
  name: (word: string) => `Is “${word}” someone’s name? If it is, take it out before this goes online.`,
  names: (words: string) => `Are ${words} people’s names? If they are, take them out before this goes online.`,
  takeOut: (word: string) => `Take out “${word}”`,
  notListed: (name: string) => `You mentioned “${name},” but we don’t cover that company yet.`,
};
export const BAR = {
  left: (names: string[]) => `${names.length} ${names.length === 1 ? 'question' : 'questions'} left: ${names.length > 3 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(', ')}`,
  next: 'Go to the next question',
  done: 'Your report is ready to send.',
};
