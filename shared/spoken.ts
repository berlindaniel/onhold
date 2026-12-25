/** Reads the numbers in spoken words, to check a proposed answer against the quote it rests on: "an hour and a half" can be 90 minutes and cannot be 900. */

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SMALL = new Map<string, number>([
  ...ONES.map((word, n) => [word, n] as const), ...TENS.flatMap((word, n) => (word ? [[word, n * 10] as const] : [])),
]);
const LOOSE = new Map<string, number>([
  ['a', 1], ['an', 1], ['once', 1], ['twice', 2], ['couple', 2], ['half', 0.5], ['quarter', 0.25], ['dozen', 12], ['noon', 12], ['midnight', 0],
]);

/** Every number in the text, in order. "forty five" is one number, "forty or fifty" is two. */
export function numbersIn(text: string): number[] {
  const found: number[] = [];
  const tokens = text.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/three[- ]quarters/g, '0.75').replace(/-/g, ' ').match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [];
  let open: number | null = null;
  let last = 0;
  const close = () => { if (open !== null) found.push(open); open = null; };
  for (const token of tokens) {
    const small = SMALL.get(token);
    if (small !== undefined) {
      // a unit after a ten, or anything after a hundred, belongs to the same number
      if (open !== null && !((last >= 20 && last < 100 && small < 10) || (last >= 100 && small < 100))) close();
      open = (open ?? 0) + small;
      last = small;
    } else if (token === 'hundred' || token === 'thousand') {
      const by = token === 'hundred' ? 100 : 1000;
      open = (open ?? found.pop() ?? 1) * by;
      last = by;
    } else if (token === 'and' && open !== null && last >= 100) {
      continue;
    } else {
      close();
      if (/^\d/.test(token)) found.push(Number(token));
      else if (LOOSE.has(token)) found.push(LOOSE.get(token)!);
    }
  }
  close();
  return found;
}

/** Minutes the words can mean: each number as minutes, or as hours when hours are mentioned, alone or added up. */
export function canBeMinutes(value: number, text: string): boolean {
  const hours = /\b(?:hours?|hrs?)\b/i.test(text);
  let sums = new Set<number>([0]);
  for (const n of numbersIn(text).slice(0, 8)) sums = new Set([...sums, ...[...sums].flatMap((sum) => (hours ? [sum + n, sum + n * 60] : [sum + n]))]);
  return value === 0 ? /\b(?:no wait|right away|immediately|instantly|zero|0|straight)\b/i.test(text) : sums.has(value);
}

const ZONE = /\b(?:eastern|central|mountain|pacific|[ecmp][sd]?t|utc|gmt)\b/i;
/** The hour the words can mean, on a 24 hour clock. A named time zone may not be where the visitor was. */
export function canBeHour(value: number, text: string): boolean {
  if (ZONE.test(text)) return false;
  if (/\b(?:afternoon|evening)\b|\d\s?p\.?m\b/i.test(text) && value < 12) return false;
  if (/\bmorning\b|\d\s?a\.?m\b/i.test(text) && value >= 12) return false;
  return numbersIn(text.replace(/:\d\d/g, '')).some((n) => Math.floor(n) % 12 === value % 12 && n < 24);
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const ON = [new RegExp(`\\b${MONTH}\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`), new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}\\b`)];
/** False when the words name a day and the date is another one. Words that name none pass. */
export function canBeDate(value: string, text: string, today: string): boolean {
  const said = text.toLowerCase();
  const back = (Date.parse(today) - Date.parse(value)) / 86_400_000;
  for (const [i, pattern] of ON.entries()) {
    const found = said.match(pattern);
    if (!found) continue;
    const [month, day] = i === 0 ? [found[1], found[2]] : [found[2], found[1]];
    return new Date(value).getUTCMonth() === MONTHS.indexOf(month) && new Date(value).getUTCDate() === Number(day);
  }
  const named = DAYS.filter((day) => said.includes(day));
  if (named.length) return named.includes(DAYS[new Date(value).getUTCDay()]);
  if (/day before yesterday/.test(said)) return back === 2;
  if (/\byesterday|last night\b/.test(said)) return back === 1;
  if (/\b(?:today|tonight|this (?:morning|afternoon|evening)|just now)\b/.test(said)) return back === 0;
  return true;
}
