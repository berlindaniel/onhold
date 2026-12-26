/** What the facts say about all companies together. Counted at build time from cited facts, never from sample reports. */
import type { Company } from './data.ts';

const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function findings(all: Company[]) {
  const confirmed = all.filter((c) => c.facts.chat.available && c.door.chat !== 'unknown');
  const records = all.flatMap((c) => (c.record?.cfpb ? [c.record.cfpb] : []));
  // every record covers the same twelve months
  const { windowStart, windowEnd } = records[0];
  const seconds = (Date.parse(windowEnd) - Date.parse(windowStart)) / 1000 + 86_400;
  return {
    /** of the chats where a source says who answers first */
    aiFirst: share(confirmed.filter((c) => c.door.chat === 'ai').length, confirmed.length),
    /** companies where a source says a person answers first, by phone or in chat */
    personFirst: all.filter((c) => c.door.phone === 'person' || c.door.chat === 'person').length,
    /** seconds from one federal complaint about a bank or payment app to the next, on average */
    complaintEvery: Math.round(seconds / records.reduce((sum, r) => sum + r.complaints, 0)),
    period: { from: windowStart, to: windowEnd },
  };
}
export type Findings = ReturnType<typeof findings>;
