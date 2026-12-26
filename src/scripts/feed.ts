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
