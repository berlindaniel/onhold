/** Published reports from the database, as the site's own Report records, by company. Reads with the publishable key, so nothing else can come back. */
import type { Report } from '../schema.ts';
import { all } from './db.ts';

interface ReportRow {
  id: string; company: string; contacted_on: string; contacted_hour: number | null; request: string; channel: string;
  ai_share: number; reached_human: boolean; minutes_to_human: number | null; reached_by: string | null; outcome: string; contacts: number;
  total_minutes: number | null; cost_usd: number | null;
  rating_overall: number; rating_access: number; rating_speed: number; rating_resolution: number; rating_people: number | null; rating_automation: number | null;
  comment_public: string | null; received_on: string;
}

export async function publishedReports(): Promise<Map<string, Report[]>> {
  const rows = await all<ReportRow>('reports?select=id,company,contacted_on,contacted_hour,request,channel,ai_share,reached_human,minutes_to_human,reached_by,outcome,contacts,total_minutes,cost_usd,rating_overall,rating_access,rating_speed,rating_resolution,rating_people,rating_automation,comment_public,received_on&order=id');
  const found = new Map<string, Report[]>();
  for (const r of rows) {
    const report = {
      id: `db-${r.id}`, sample: false, date: r.contacted_on, receivedOn: r.received_on, contactedHour: r.contacted_hour,
      request: r.request, channel: r.channel, aiShare: r.ai_share, reachedHuman: r.reached_human, minutesToHuman: r.minutes_to_human, reachedBy: r.reached_by,
      outcome: r.outcome, contacts: r.contacts, totalMinutes: r.total_minutes, costUsd: r.cost_usd,
      ratings: { overall: r.rating_overall, access: r.rating_access, speed: r.rating_speed, resolution: r.rating_resolution, people: r.rating_people, automation: r.rating_automation },
      text: r.comment_public, origin: null,
    } as Report;
    found.set(r.company, [...(found.get(r.company) ?? []), report]);
  }
  return found;
}
