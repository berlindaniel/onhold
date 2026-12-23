/**
 * Drift report: compare the curated company file with what the collector last saw.
 * It never edits curated facts. It tells a reviewer what to look at.
 */
import type { CompanyFile, ObservedFile } from '../schema.ts';
import { paths, readJson, readJsonIfExists } from './io.ts';

export interface Verification {
  /** curated number -> page URL and date where the collector saw it */
  seen: Map<string, { url: string; date: string }>;
  /** numbers found as tel: links or structured data that the curated file does not list */
  candidates: { number: string; display: string; url: string; context: string }[];
  pagesRead: number;
  pagesTotal: number;
}

export function verify(company: CompanyFile, observed: ObservedFile | null): Verification {
  const seen = new Map<string, { url: string; date: string }>();
  const candidates: Verification['candidates'] = [];
  const pages = observed?.pages ?? [];
  const curated = new Set(company.phones.map((p) => p.number));
  for (const page of pages) {
    if (page.outcome !== 'ok') continue;
    for (const phone of page.phones) {
      if (curated.has(phone.number)) {
        if (!seen.has(phone.number)) seen.set(phone.number, { url: page.url, date: page.fetchedAt.slice(0, 10) });
      } else if (phone.via !== 'text' && !candidates.some((c) => c.number === phone.number)) {
        candidates.push({ number: phone.number, display: phone.display, url: page.url, context: phone.context });
      }
    }
  }
  return { seen, candidates, pagesRead: pages.filter((p) => p.outcome === 'ok').length, pagesTotal: pages.length };
}

export function driftReport(slugs: string[]): string {
  const lines: string[] = ['## Drift report', ''];
  for (const slug of slugs) {
    const company = readJson<CompanyFile>(paths.company(slug));
    const observed = readJsonIfExists<ObservedFile>(paths.observed(slug));
    const v = verify(company, observed);
    lines.push(`### ${company.name} (${v.pagesRead}/${v.pagesTotal} seed pages read)`);
    if (v.pagesRead === 0) {
      lines.push('- No seed page could be read. Curated facts rest on their cited sources only.', '');
      continue;
    }
    for (const phone of company.phones) {
      const hit = v.seen.get(phone.number);
      lines.push(hit
        ? `- confirmed: ${phone.display} (${phone.label}) seen on ${hit.url}`
        : `- NOT SEEN: ${phone.display} (${phone.label}) is not on any seed page that was read. Check it still exists.`);
    }
    for (const c of v.candidates.slice(0, 8)) {
      lines.push(`- new number: ${c.display} on ${c.url} ("${c.context.slice(0, 90)}")`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
