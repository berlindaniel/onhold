/** Published reports as the jobs Worker serves them. Its files change at most once a minute. */
export interface LiveReport {
  id: string; contacted_on: string; request: string; channel: string; outcome: string; reached_human: boolean;
  minutes_to_human: number | null; rating_overall: number; comment: string | null;
}
export interface LiveCompany {
  slug: string;
  name: string;
  window: Record<string, number | null>;
  recent: LiveReport[];
  worked: { request: string; channel: string; reached_by: string | null; reports: number; resolved_rate: number; wait_minutes: number | null }[];
}

export async function read<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;  // the page is complete without it
  }
}

/** How long it took to reach a person, as a short label. */
export const waited = (r: LiveReport) => (!r.reached_human ? 'No person' : r.minutes_to_human === null ? null : `${r.minutes_to_human} min to a person`);

/** Companies asked for their latest reports at one time, and the reports shown. */
const ASKED = 5;
const SHOWN = 3;

/** The newest reports of all companies. A company is asked again only when its number of reports has changed. */
export function latest(live: string) {
  const seen = new Map<string, { reports: number; recent: LiveCompany['recent']; name: string }>();
  return async () => {
    const all = await read<Omit<LiveCompany, 'recent' | 'worked'>[]>(`${live}/v1/companies.json`);
    if (!all) return null;
    const moved = all.filter((c) => c.window.reports && c.window.reports !== seen.get(c.slug)?.reports)
      .sort((a, b) => b.window.reports! - a.window.reports!).slice(0, ASKED);
    for (const file of await Promise.all(moved.map((c) => read<LiveCompany>(`${live}/v1/companies/${c.slug}.json`)))) {
      if (file) seen.set(file.slug, { reports: file.window.reports!, recent: file.recent, name: file.name });
    }
    return [...seen].flatMap(([slug, { name, recent }]) => recent.map((report) => ({ slug, name, report })))
      .sort((a, b) => b.report.contacted_on.localeCompare(a.report.contacted_on)).slice(0, SHOWN);
  };
}
