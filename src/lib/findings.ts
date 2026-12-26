/** What the facts say about all companies together. Counted at build time from cited facts, never from sample reports. */
import type { Company } from './data.ts';

const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function findings(all: Company[]) {
  const confirmed = all.filter((c) => c.facts.chat.available && c.door.chat !== 'unknown');
  return {
    /** of the chats where a source says who answers first */
    aiFirst: share(confirmed.filter((c) => c.door.chat === 'ai').length, confirmed.length),
    /** companies where a source says a person answers first, by phone or in chat */
    personFirst: all.filter((c) => c.door.phone === 'person' || c.door.chat === 'person').length,
  };
}
export type Findings = ReturnType<typeof findings>;
