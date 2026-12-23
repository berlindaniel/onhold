/**
 * Official datasets -> data/public-record/<slug>.json
 *
 *   node pipeline/public-record.ts            all companies
 *   node pipeline/public-record.ts chase      only these
 *   node pipeline/public-record.ts --dry-run  fetch and print, write nothing
 *
 * CFPB: the Consumer Complaint Database has a public JSON API. For every company file with
 *       datasets.cfpbCompany we pull the last 12 complete months and keep the aggregates.
 * DOT:  the Air Travel Consumer Report is published as PDF tables. Figures are entered by hand
 *       into data/public-record/_dot.json with the report URL, and copied through here.
 */
import { CompanyFile, PublicRecord } from './schema.ts';
import { companySlugs, parseArgs, paths, readJson, readJsonIfExists, sleep, writeJson } from './lib/io.ts';

const API = 'https://www.consumerfinance.gov/data-research/consumer-complaints/search/api/v1/';
const SEARCH_UI = 'https://www.consumerfinance.gov/data-research/consumer-complaints/search/';

const { flags, slugs: requested } = parseArgs();
const dryRun = flags.has('dry-run');

/** Last 12 complete calendar months, so partial months never skew a rate. */
function window12(): { start: string; end: string } {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
  const start = new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth() + 1, 1));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { start: iso(start), end: iso(end) };
}

type Bucket = { key: string; doc_count: number };
const buckets = (aggs: any, name: string): Bucket[] => aggs?.[name]?.[name]?.buckets ?? [];
const top = (list: Bucket[], n: number) => list.slice(0, n).map((b) => ({ label: b.key, count: b.doc_count }));

async function fetchCfpb(company: string) {
  const { start, end } = window12();
  const query = new URLSearchParams({ company, date_received_min: start, date_received_max: end, size: '0' });
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${API}?${query}`, {
        headers: { accept: 'application/json', 'user-agent': 'support-facts-collector/0.1 (public dataset reader)' },
        signal: AbortSignal.timeout(120_000),
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`CFPB API answered HTTP ${res.status} for "${company}"`);
      const body: any = await res.json();
      const total: number = body.hits?.total?.value ?? 0;
      const responses = buckets(body.aggregations, 'company_response');
      const timely = buckets(body.aggregations, 'timely');
      const count = (list: Bucket[], key: string) => list.find((b) => b.key === key)?.doc_count ?? 0;
      // "In progress" complaints have no outcome yet, so rates use closed complaints only.
      const closed = responses.filter((b) => b.key !== 'In progress').reduce((sum, b) => sum + b.doc_count, 0);
      const monetary = count(responses, 'Closed with monetary relief');
      const nonMonetary = count(responses, 'Closed with non-monetary relief');
      const timelyTotal = timely.reduce((sum, b) => sum + b.doc_count, 0);
      const uiQuery = new URLSearchParams({ company, date_received_min: start, date_received_max: end, tab: 'List' });
      return {
        company,
        windowStart: start,
        windowEnd: end,
        complaints: total,
        timelyRate: timelyTotal ? count(timely, 'Yes') / timelyTotal : null,
        reliefRate: closed ? (monetary + nonMonetary) / closed : null,
        monetaryReliefRate: closed ? monetary / closed : null,
        responses: top(responses, 6),
        topProducts: top(buckets(body.aggregations, 'product'), 4),
        topIssues: top(buckets(body.aggregations, 'issue'), 5),
        url: `${SEARCH_UI}?${uiQuery}`,
      };
    } catch (err) {
      lastError = err;
      await sleep(1500 * attempt);
    }
  }
  throw lastError;
}

const dotTable = readJsonIfExists<Record<string, PublicRecord['dot']>>(paths.dotManual()) ?? {};
const all = companySlugs();
const run = requested.length ? requested : all;
let failures = 0;

for (const slug of run) {
  const company = CompanyFile.parse(readJson(paths.company(slug)));
  let cfpb: PublicRecord['cfpb'] = null;
  if (company.datasets.cfpbCompany) {
    try {
      cfpb = await fetchCfpb(company.datasets.cfpbCompany);
      if (cfpb.complaints === 0) {
        console.warn(`${slug}: CFPB returned 0 complaints for "${company.datasets.cfpbCompany}". Check the company string.`);
      }
    } catch (err) {
      failures++;
      console.error(`${slug}: CFPB fetch failed (${err instanceof Error ? err.message : err}). Keeping the previous file.`);
      continue;
    }
    await sleep(800);
  }
  const dot = dotTable[slug] ?? null;
  if (!cfpb && !dot) {
    console.log(`${slug.padEnd(16)} no official dataset covers this company`);
    continue;
  }
  const record = PublicRecord.parse({ slug, fetchedAt: new Date().toISOString(), cfpb, dot });
  const pct = (n: number | null) => (n === null ? 'n/a' : `${(n * 100).toFixed(1)}%`);
  console.log(
    `${slug.padEnd(16)} ` +
      (cfpb ? `CFPB ${cfpb.complaints.toLocaleString('en-US')} complaints, relief ${pct(cfpb.reliefRate)}, timely ${pct(cfpb.timelyRate)}` : '') +
      (dot ? ` DOT ${dot.period}` : ''),
  );
  if (!dryRun) writeJson(paths.publicRecord(slug), record);
}

if (failures) process.exitCode = 1;
