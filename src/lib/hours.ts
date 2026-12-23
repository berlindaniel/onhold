/**
 * Opening-hours maths shared by the build (summaries, scoring) and the browser (live status).
 * No dependencies, so it can ship to the client as is.
 */
export type Day = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type Hours =
  | { kind: 'always' }
  | { kind: 'weekly'; tz: string; spans: { days: Day[]; open: string; close: string }[] }
  | { kind: 'unknown' };

export const DAYS: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABEL: Record<Day, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
const WEEK = 7 * 1440;

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Open intervals as minutes since Monday 00:00, merged where they touch. */
export function weekIntervals(hours: Hours): [number, number][] {
  if (hours.kind === 'always') return [[0, WEEK]];
  if (hours.kind !== 'weekly') return [];
  const raw: [number, number][] = [];
  for (const span of hours.spans) {
    for (const day of span.days) {
      const base = DAYS.indexOf(day) * 1440;
      raw.push([base + toMinutes(span.open), base + toMinutes(span.close)]);
    }
  }
  raw.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of raw) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

export function staffedHoursPerWeek(hours: Hours): number | null {
  if (hours.kind === 'unknown') return null;
  return weekIntervals(hours).reduce((sum, [a, b]) => sum + (b - a), 0) / 60;
}

function formatClock(minutesOfDay: number): string {
  const m = ((minutesOfDay % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const min = m % 60;
  const suffix = h24 < 12 ? 'AM' : 'PM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}${min ? `:${String(min).padStart(2, '0')}` : ''} ${suffix}`;
}

const TZ_NAMES: Record<string, string> = {
  'America/New_York': 'ET',
  'America/Chicago': 'CT',
  'America/Denver': 'MT',
  'America/Phoenix': 'MT',
  'America/Los_Angeles': 'PT',
};
export const tzLabel = (tz: string) => (tz === 'local' ? 'your local time' : TZ_NAMES[tz] ?? tz.split('/').pop()!.replace(/_/g, ' '));

/** "Mon to Fri 7 AM to 10 PM, Sat to Sun 8 AM to 6 PM ET" */
export function hoursSummary(hours: Hours): string {
  if (hours.kind === 'always') return '24 hours, every day';
  if (hours.kind === 'unknown') return 'Hours not published';
  const parts = hours.spans.map((span) => {
    const idx = span.days.map((d) => DAYS.indexOf(d)).sort((a, b) => a - b);
    const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
    const days =
      idx.length === 7 ? 'Every day'
      : contiguous && idx.length > 2 ? `${DAY_LABEL[DAYS[idx[0]]]} to ${DAY_LABEL[DAYS[idx[idx.length - 1]]]}`
      : idx.map((i) => DAY_LABEL[DAYS[i]]).join(', ');
    const allDay = span.open === '00:00' && span.close === '24:00';
    return allDay ? `${days} 24 hours` : `${days} ${formatClock(toMinutes(span.open))} to ${formatClock(toMinutes(span.close))}`;
  });
  return `${parts.join(', ')} ${tzLabel(hours.tz)}`;
}

export interface LineState {
  state: 'open' | 'closed' | 'unknown';
  /** "Open now", "Closed", "Open 24/7", "Hours not published" */
  label: string;
  /** "Closes 10 PM ET, in 2h 14m" */
  detail: string;
  /** Minutes since Monday 00:00 in the line's timezone, for the week strip marker */
  weekMinute: number | null;
}

/** Minutes since Monday 00:00 as seen in `tz` ("local" = the viewer's own zone). */
export function weekMinuteIn(tz: string, now: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    ...(tz === 'local' ? {} : { timeZone: tz }),
    weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const day = DAYS.indexOf(get('weekday').toLowerCase().slice(0, 3) as Day);
  return day * 1440 + Number(get('hour')) * 60 + Number(get('minute'));
}

function duration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function lineState(hours: Hours, now: Date): LineState {
  if (hours.kind === 'always') return { state: 'open', label: 'Open now', detail: '24 hours, every day', weekMinute: null };
  if (hours.kind === 'unknown') return { state: 'unknown', label: 'Hours not published', detail: '', weekMinute: null };

  const zone = hours.tz === 'local' ? '' : ` ${tzLabel(hours.tz)}`;
  const minute = weekMinuteIn(hours.tz, now);
  const intervals = weekIntervals(hours);
  if (intervals.length === 1 && intervals[0][0] === 0 && intervals[0][1] === WEEK) {
    return { state: 'open', label: 'Open now', detail: '24 hours, every day', weekMinute: minute };
  }
  // An interval ending at week's end may continue into Monday morning.
  const wrapsWeek = intervals.length > 1 && intervals[0][0] === 0 && intervals[intervals.length - 1][1] === WEEK;

  for (const [start, end] of intervals) {
    if (minute >= start && minute < end) {
      const realEnd = wrapsWeek && end === WEEK ? WEEK + intervals[0][1] : end;
      return {
        state: 'open',
        label: 'Open now',
        detail: `Closes ${formatClock(realEnd)}${zone}, in ${duration(realEnd - minute)}`,
        weekMinute: minute,
      };
    }
  }
  const next = intervals.find(([start]) => start > minute) ?? [intervals[0][0] + WEEK, 0];
  const opensAt = next[0];
  const dayIndex = Math.floor((opensAt % WEEK) / 1440);
  const sameDay = Math.floor(opensAt / 1440) === Math.floor(minute / 1440);
  const tomorrow = Math.floor(opensAt / 1440) === Math.floor(minute / 1440) + 1;
  // "Tomorrow" in the line's timezone can still be today for the reader, so a short wait drops the day word.
  const soon = opensAt - minute <= 12 * 60;
  const when = sameDay || soon ? '' : tomorrow ? 'tomorrow ' : `${DAY_LABEL[DAYS[dayIndex]]} `;
  return {
    state: 'closed',
    label: 'Closed now',
    detail: `Opens ${when}${formatClock(opensAt)}${zone}, in ${duration(opensAt - minute)}`,
    weekMinute: minute,
  };
}
