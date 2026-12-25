/**
 * Plain words for the guides. The research files hold terse labels such as "Refund time" or "Exclusion". Here each one
 * becomes a question a visitor would ask, by fixed rules, so the same fact is asked the same way for every company.
 * Answers keep the words of the data file.
 */
export type SceneName =
  | 'call' | 'key' | 'say' | 'type' | 'open' | 'tap' | 'app' | 'person' | 'ring' | 'list' | 'write' | 'save' | 'calendar' | 'clock'
  | 'mail' | 'store' | 'search' | 'rate' | 'office' | 'money' | 'cancel' | 'change' | 'receipt' | 'megaphone' | 'lock' | 'done' | 'check' | 'stop' | 'info';

export interface Row { label: string; value: string }
/** One question and its answers. `about` says which case an answer is for. */
export interface Fact {
  scene: SceneName;
  question: string;
  answers: { about: string | null; text: string }[];
}

/** First match wins. `keep` puts the label beside the answer, for labels that say more than the question does. */
const QUESTIONS: { test: RegExp; scene: SceneName; question: string; keep?: boolean }[] = [
  { test: /^(no fee|free cancellation|no-fee window|window without fee|accounts without overdraft fees)$/, scene: 'money', question: 'When is it free?' },
  { test: /^fee limit$/, scene: 'money', question: 'How many fees can they charge?' },
  { test: /^late fee cutoff/, scene: 'calendar', question: 'When is a payment late?' },
  { test: /^(fee|fees|cost)$/, scene: 'money', question: 'Does it cost money?' },
  { test: /\bfee( from .*)?$/, scene: 'money', question: 'Does it cost money?', keep: true },
  { test: /^full refund window$/, scene: 'calendar', question: 'How long can I get all my money back?' },
  { test: /deadline|window|^free trial$|limit to report/, scene: 'calendar', question: 'How long do I have?' },
  { test: /^(refund time|longest refund time|payment time|settlement time|credit on card statement|refund timing)/, scene: 'money', question: 'When do I get my money?' },
  { test: /^(refund|refund amount|refund covers|refund for .*|refund after .*|reimbursement|liability (cap|limit)|food limit|credit)$/, scene: 'money', question: 'How much can I get back?' },
  { test: /^(refund destination|refund method|refund form|final balance)$/, scene: 'money', question: 'How does the money come back?' },
  { test: /^deduct/, scene: 'money', question: 'What do they take off?' },
  { test: /response|resolution time|review (time|period)|processing time|^reply$|inspection time|update time|follow-up/, scene: 'clock', question: 'When will I hear back?' },
  { test: /^(acknowledgement|confirmation)$/, scene: 'save', question: 'How do I know they got it?' },
  { test: /^(track|status|status update)/, scene: 'open', question: 'Where can I check on it?' },
  { test: /effective|^start date$|^switch time$/, scene: 'calendar', question: 'When does the change happen?' },
  { test: /^(access ends|end of coverage)/, scene: 'calendar', question: 'When does it stop?' },
  { test: /^(condition|precondition|deadline basis|recommended)/, scene: 'check', question: 'What is the rule?' },
  { test: /^eligible/, scene: 'check', question: 'What is allowed?' },
  { test: /^(exclusion|not eligible|scope|aircraft scope|photo estimate exclusion|pending transactions)$/, scene: 'stop', question: 'What is not covered?' },
  { test: /^(sign-in|written request|notarization|notice)$/, scene: 'write', question: 'What do they ask for?', keep: true },
  { test: /^(method|methods|first step|request method|submission|process|bank process|escalation process|other methods|other routes|other requests)$/, scene: 'info', question: 'How do I ask?' },
  { test: /^check first$/, scene: 'check', question: 'What should I check first?' },
  { test: /^phone hours|^hours$|phone closures/, scene: 'clock', question: 'When can I call?' },
  { test: /^chat hours$/, scene: 'clock', question: 'When can I chat?' },
  { test: /^(escalation|arbitration|if (still )?stuck|if the host)/, scene: 'person', question: 'Who can help next?' },
  { test: /^phone( only)?$/, scene: 'call', question: 'Can I call?' },
  { test: /^chat$/, scene: 'type', question: 'Can I chat?' },
  { test: /^(online|bank account online)$/, scene: 'open', question: 'Can I do it online?' },
  { test: /^web$/, scene: 'open', question: 'What do I do on the website?' },
  { test: /^app$/, scene: 'app', question: 'What do I do in the app?' },
  { test: /^fax$/, scene: 'mail', question: 'Can I send a fax?' },
  { test: /^mail$/, scene: 'mail', question: 'Can I send it by mail?' },
  { test: /^start point/, scene: 'info', question: 'Where do I start?' },
  { test: /^possible results$|^outcome$/, scene: 'info', question: 'What can happen?' },
  { test: /^cfpb complaint$/, scene: 'office', question: 'How do I reach the CFPB?' },
  { test: /validity|expiry/, scene: 'calendar', question: 'When does it run out?' },
  { test: /^booking source$/, scene: 'open', question: 'Where must I have booked?' },
  { test: /^connection time/, scene: 'calendar', question: 'When does the service start?' },
  { test: /^form topic$/, scene: 'tap', question: 'What do I pick on the form?' },
  { test: /^at the voice menu$/, scene: 'say', question: 'What do I say on the phone?' },
  { test: /^moving the number$/, scene: 'call', question: 'Can I move my phone number?' },
  { test: /^(payment|collection) during/, scene: 'money', question: 'Do I still have to pay?' },
  { test: /equipment return$|^return (shipping|location)$/, scene: 'mail', question: 'How do I send it back?' },
  { test: /^warranty$/, scene: 'calendar', question: 'How long is it covered?' },
  { test: /^(payment|charges owed|installment balance|down payment|maximum charge|payment agreement)$/, scene: 'money', question: 'What do I have to pay?', keep: true },
  { test: /^(limit|attempts)$/, scene: 'info', question: 'How often can I do it?' },
  { test: /^(alternative|service types|changes offered)$/, scene: 'info', question: 'What can I choose?' },
  { test: /^(side effect|linked accounts)$/, scene: 'info', question: 'What else happens?', keep: true },
  { test: /^provisional credit$/, scene: 'money', question: 'Do I get money while I wait?' },
  { test: /^refund decision$/, scene: 'money', question: 'When do I know about my refund?' },
  { test: /^(reopening|reactivation)$/, scene: 'change', question: 'Can I undo it?' },
  { test: /^helps your case$/, scene: 'list', question: 'What helps my case?' },
  { test: /^source date$/, scene: 'calendar', question: 'How old is this information?' },
  { test: /^exception$/, scene: 'info', question: 'Is there an exception?' },
  { test: /^callback$/, scene: 'ring', question: 'Can they call me?' },
  { test: /^assistant$/, scene: 'type', question: 'Which chat helper can I ask?' },
  { test: /^order list$/, scene: 'list', question: 'Where are my orders?' },
  { test: /^relay service$/, scene: 'call', question: 'Is there a relay service?' },
  { test: /^replacement delivery$/, scene: 'calendar', question: 'When does the new one come?' },
  { test: /^stopping auto pay$/, scene: 'cancel', question: 'How do I stop Auto Pay?' },
  { test: /^mid-cycle wireless billing$|^full refund condition$|^total loss basis$/, scene: 'check', question: 'What is the rule?', keep: true },
  { test: /^no refund received$/, scene: 'money', question: 'What if my refund doesn’t come?' },
  { test: /^without an account$/, scene: 'person', question: 'What if I have no account?' },
  { test: /^if not cancelable$/, scene: 'stop', question: 'What if it can’t be cancelled?' },
  { test: /^billed by other company$/, scene: 'receipt', question: 'What if another company bills me?' },
  { test: /^card details stolen$/, scene: 'receipt', question: 'What if my card was stolen?' },
  { test: /^extra damage found$/, scene: 'info', question: 'What if they find more damage?' },
  { test: /^charged$/, scene: 'receipt', question: 'What if I’m charged after I cancel?' },
];
/** These two say what is covered when they name what is in, not what is out. */
const COVERED = /^(scope|aircraft scope)$/;

/** "Deadline for Medicare plans", "Fee: Flex fare" and "Window in California" are a base and what it is about. */
export function split(label: string): { base: string; about: string | null } {
  const at = /^(.+?)(: | (?=(?:for|in|if|without|before|after|by) )| (?=\())(.+)$/.exec(label);
  if (!at || /^(In person|Billed by|If|After|At) /i.test(label)) return { base: label, about: null };
  return { base: at[1], about: at[3].replace(/^for /, '').replace(/^\((.+)\)$/, '$1') };
}
export const upper = (text: string) => text.replace(/^./, (c) => c.toUpperCase());
/** Names that stand first in a documented step. */
const PROPER = /^([A-Z][A-Z]|Con Edison|Duke|Florida|Georgia|Virginia)/;
export const lower = (text: string) => (PROPER.test(text) ? text : text.replace(/^./, (c) => c.toLowerCase()));

/** Labels that begin with a name keep their capital in "What about …?". */
const NAMED = /^(CD|Fios|Internet and U-verse|Mac|Medicare|Samsung|Subscribe|Walmart)\b/;
/** The question for a label that no rule above covers. */
function whatAbout(label: string): string {
  if (/^If /.test(label)) return `What if ${label.slice(3)}?`;
  const name = NAMED.test(label) ? label : lower(label);
  const one = /^(CD|Mac)\b|(purchase|bag|fare|ticket|card|account|charge|refund|difference)$/.test(name);
  return `What about ${one ? (/^[aeio]/i.test(name) ? 'an ' : 'a ') : ''}${name}?`;
}

const NOTHING = /^(not published|none listed|appeal process not published)$/i;
export const unsaid = (value: string) => NOTHING.test(value);
export function answer(value: string, question = ''): string {
  if (unsaid(value)) return 'The company doesn’t say';
  if (question === 'Does it cost money?' && /^None(?=$| \()/.test(value)) return value.replace(/^None/, 'No');
  return value.replace(/\bEOB\b/g, 'Explanation of Benefits');
}

/** Rows as questions. Rows with the same question share it. */
export function facts(rows: Row[]): Fact[] {
  const list: Fact[] = [];
  for (const row of rows) {
    const { base, about } = split(row.label);
    const key = base.toLowerCase();
    const known = QUESTIONS.find((q) => q.test.test(key));
    const covered = COVERED.test(key);
    const question = covered ? 'What is covered?' : known?.question ?? whatAbout(row.label);
    const note = known?.keep ? [base, about].filter(Boolean).join(': ') : known ? about : null;
    const entry = { about: note && upper(note), text: answer(row.value, question) };
    const same = list.find((fact) => fact.question === question);
    if (same) same.answers.push(entry);
    else list.push({ scene: covered ? 'check' : known?.scene ?? 'info', question, answers: [entry] });
  }
  return list;
}

/** Task names that do not follow "I want to" on their own. */
const SPOKEN: [RegExp, string][] = [
  [/^Baggage claim$/, 'make a baggage claim'],
  [/^Refund (?=a )/, 'get a refund for '],
  [/^Claim for /, 'make a claim for '],
  [/^Handle /, 'get help with '],
  [/^Question /, 'ask about '],
];
/** What a caller says: "Report a charge you do not recognize" becomes "I want to report a charge I do not recognize". */
export function request(label: string): string {
  const name = label.replace(/ \(.*\)$/, '');
  const known = SPOKEN.find(([test]) => test.test(name));
  const task = (known ? name.replace(known[0], known[1]) : lower(name)).replace(/\byou\b/g, 'I').replace(/\byour\b/g, 'my');
  return `I want to ${task}`;
}
