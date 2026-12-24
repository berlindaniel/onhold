/** What differs between two readings of the same page. Pure, so it can be tested without a database. */
import type { ObservedPage } from '../schema.ts';

const FIELDS: Record<string, (page: ObservedPage) => string[]> = {
  phones: (p) => (p.phones ?? []).map((x) => x.number),
  emails: (p) => p.emails ?? [],
  socials: (p) => p.socials ?? [],
  textCodes: (p) => p.textCodes ?? [],
  taskLinks: (p) => (p.taskLinks ?? []).map((x) => `${x.task} ${x.url}`),
  options: (p) => p.options ?? [],
  hoursMentions: (p) => p.hoursMentions ?? [],
  chatVendors: (p) => (p.chatVendors ?? []).map((x) => x.vendor),
  signals: (p) => Object.entries(p.signals ?? {}).filter(([, on]) => on).map(([name]) => name),
};

export interface Change {
  field: string;
  added: string[];
  removed: string[];
}

export function changes(before: ObservedPage, after: ObservedPage): Change[] {
  return Object.entries(FIELDS).flatMap(([field, read]) => {
    const old = new Set(read(before));
    const now = new Set(read(after));
    const added = [...now].filter((v) => !old.has(v)).sort();
    const removed = [...old].filter((v) => !now.has(v)).sort();
    return added.length || removed.length ? [{ field, added, removed }] : [];
  });
}
