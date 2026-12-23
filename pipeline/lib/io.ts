import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
/** ONHOLD_DATA points every script at another data directory (fixtures, tests). */
export const DATA = process.env.ONHOLD_DATA ?? join(ROOT, 'data');

export function readJson<T = unknown>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

export function readJsonIfExists<T = unknown>(path: string): T | null {
  return existsSync(path) ? readJson<T>(path) : null;
}

export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

/** Slugs of every curated company file. Files starting with "_" are examples. */
export function companySlugs(): string[] {
  return readdirSync(join(DATA, 'companies'))
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .map((f) => f.replace(/\.json$/, ''))
    .sort();
}

export const paths = {
  company: (slug: string) => join(DATA, 'companies', `${slug}.json`),
  observed: (slug: string) => join(DATA, 'observed', `${slug}.json`),
  publicRecord: (slug: string) => join(DATA, 'public-record', `${slug}.json`),
  reports: (slug: string) => join(DATA, 'reports', `${slug}.json`),
  sampleReports: (slug: string) => join(DATA, 'reports-sample', `${slug}.json`),
  sampleHistory: (slug: string) => join(DATA, 'reports-sample', 'history', `${slug}.json`),
  snapshots: (slug: string) => join(DATA, 'snapshots', `${slug}.json`),
  dotManual: () => join(DATA, 'public-record', '_dot.json'),
};

/** CLI helper: positional args are slugs, anything starting with -- is a flag. */
export function parseArgs(argv = process.argv.slice(2)) {
  const flags = new Set(argv.filter((a) => a.startsWith('--')).map((a) => a.slice(2)));
  const slugs = argv.filter((a) => !a.startsWith('--'));
  return { flags, slugs };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
