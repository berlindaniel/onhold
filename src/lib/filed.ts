/** The reports a visitor filed from this browser, for Your reports. No dependencies on the page, so the tests share it. */
import type { Report } from '../../pipeline/schema.ts';
import { CODE_DAYS } from '../../shared/delete-code.ts';

/** Named as on the report form. */
export interface Filed {
  /** hash of the delete code's secret: enough to take the report off the list once it is deleted, not enough to delete it */
  key: string;
  /** the day it was received */
  day: string;
  company: string;
  contacted_on: string;
  request: Report['request'];
  channel: Report['channel'];
  reached_human: boolean;
  minutes_to_human: number | null;
  outcome: Report['outcome'];
  rating_overall: number;
}

/** As long as a report stays on the site. */
export const FILED_DAYS = CODE_DAYS;

/** The ones filed in that time, by the day of contact, newest first. */
export const recent = (filed: Filed[], now = Date.now()) =>
  filed.filter(({ day }) => now - Date.parse(day) < (FILED_DAYS + 1) * 86_400_000).sort((a, b) => b.contacted_on.localeCompare(a.contacted_on));
