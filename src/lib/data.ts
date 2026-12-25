/**
 * Build-time data access. Reads the files under data/, validates them against the
 * pipeline schema, and joins the layers into one record per company.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CompanyFile, ObservedFile, PublicRecord, ReportsFile, SnapshotsFile, type Report, type Snapshot } from '../../pipeline/schema.ts';
import { verify, type Verification } from '../../pipeline/lib/drift.ts';
import { countedReports, frontDoor, pickReports, reach, reportStats, type FrontDoorSummary, type Reach, type ReportStats } from './scoring.ts';

// ONHOLD_DATA lets tests and design work point the build at a fixture directory.
const DATA = process.env.ONHOLD_DATA ?? join(process.cwd(), 'data');
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const readIf = <T>(path: string, schema: { parse: (v: unknown) => T }): T | null => (existsSync(path) ? schema.parse(read(path)) : null);

export interface Company {
  facts: CompanyFile;
  observed: ObservedFile | null;
  verification: Verification;
  record: PublicRecord | null;
  reports: Report[];
  stats: ReportStats | null;
  /** older synthetic reports; they draw the trend graphs while `stats` is a sample, and count nowhere else */
  sampleHistory: Report[];
  /** published real reports of the past 30 days */
  real: { counted: number };
  /** daily history, oldest first; empty until the first snapshot is pulled */
  snapshots: Snapshot[];
  reach: Reach;
  door: FrontDoorSummary;
}

export const INDUSTRIES = {
  airline: { label: 'Airlines', singular: 'Airline' },
  telecom: { label: 'Telecom', singular: 'Telecom' },
  banking: { label: 'Banking', singular: 'Banking' },
  'retail-tech': { label: 'Retail and tech', singular: 'Retail and tech' },
  insurance: { label: 'Insurance', singular: 'Insurance' },
  utilities: { label: 'Utilities', singular: 'Utility' },
  travel: { label: 'Travel', singular: 'Travel' },
} as const;

let cache: Company[] | null = null;

export function companies(): Company[] {
  if (cache) return cache;
  const slugs = readdirSync(join(DATA, 'companies'))
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .map((f) => f.replace(/\.json$/, ''));

  cache = slugs
    .map((slug) => {
      const facts = CompanyFile.parse(read(join(DATA, 'companies', `${slug}.json`)));
      const observed = readIf(join(DATA, 'observed', `${slug}.json`), ObservedFile);
      const record = readIf(join(DATA, 'public-record', `${slug}.json`), PublicRecord);
      const real = readIf(join(DATA, 'reports', `${slug}.json`), ReportsFile)?.reports ?? [];
      const sample = readIf(join(DATA, 'reports-sample', `${slug}.json`), ReportsFile)?.reports ?? [];
      const snapshots = readIf(join(DATA, 'snapshots', `${slug}.json`), SnapshotsFile)?.snapshots ?? [];
      // Real reports stay out of this repository, but the daily figures made from them are here. Once a company has had
      // one, the graphs and scores read those, and the sample is gone for good.
      const scored = snapshots.some((s) => s.quality !== null);
      const reports = scored ? real : pickReports(real, sample);
      return {
        facts,
        observed,
        verification: verify(facts, observed),
        record,
        reports,
        stats: reportStats(reports),
        sampleHistory: readIf(join(DATA, 'reports-sample', 'history', `${slug}.json`), ReportsFile)?.reports ?? [],
        real: { counted: Math.max(countedReports(real), snapshots.at(-1)?.reports ?? 0) },
        snapshots,
        reach: reach(facts),
        door: frontDoor(facts),
      };
    })
    .sort((a, b) => b.reach.score - a.reach.score || a.facts.shortName.localeCompare(b.facts.shortName));
  return cache;
}

/** Site-relative link that respects the configured base path. */
export function href(path = '/'): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export const REPO = 'berlindaniel/onhold';
export const REPO_URL = `https://github.com/${REPO}`;

/** Dates print as YYYY-MM-DD. */
export const formatDate = (iso: string) => iso.slice(0, 10);

export const pct = (n: number | null, digits = 0) => (n === null ? 'n/a' : `${(n * 100).toFixed(digits)}%`);
