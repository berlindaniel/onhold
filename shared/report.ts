/**
 * What the report form sends. Read by the form, the intake Worker and the tests, so the three cannot drift.
 * The field names are the database's column names.
 */
import { z } from 'zod';
import { DELETE_CODE, codeDay } from './delete-code.ts';
import { REACHED_BY, Report } from '../pipeline/schema.ts';

/** Raise this when the wording a reporter agrees to changes (report form and privacy page). */
export const CONSENT_VERSION = 2;
export const COMMENT_MAX = 600;

const rating = z.number().int().min(1).max(5);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d));

export const SentReport = z.object({
  company: z.string().regex(/^[a-z0-9-]{1,60}$/),
  contacted_on: isoDate,
  contacted_hour: z.number().int().min(0).max(23).nullable(),
  request: Report.shape.request,
  channel: Report.shape.channel,
  ai_share: z.number().int().min(0).max(100),
  reached_human: z.boolean(),
  minutes_to_human: z.number().min(0).max(1440).nullable(),
  reached_by: z.enum(REACHED_BY.map((way) => way.id) as [string, ...string[]]).nullable(),
  outcome: Report.shape.outcome,
  contacts: z.number().int().min(1).max(50),
  total_minutes: z.number().int().min(0).max(10080).nullable(),
  cost_usd: z.number().min(0).max(100_000).nullable(),
  rating_overall: rating,
  rating_access: rating,
  rating_speed: rating,
  rating_resolution: rating,
  rating_people: rating.nullable(),
  rating_automation: rating.nullable(),
  /** 0 to 10, for NPS. Null from a form that was opened before the question existed. */
  recommend: z.number().int().min(0).max(10).nullable().default(null),
  comment: z.string().max(COMMENT_MAX).nullable(),
});
export type SentReport = z.input<typeof SentReport>;

export const Submission = z.object({
  /** chosen by the sender, so that sending twice stores once */
  id: z.uuid(),
  report: SentReport,
  /** the bot test's token */
  token: z.string().max(2048),
  /** made by the sender and shown to them once, after the day it was received; deletes the report */
  delete_code: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  /** time spent on the form; only added to the day's total */
  seconds: z.number().int().min(1).max(3600).optional(),
  /** hidden form field: people leave it empty */
  website: z.string().max(200).default(''),
  consent: z.object({
    // The site and the Worker deploy at different moments, so earlier wordings still count.
    version: z.number().int().min(1).max(CONSENT_VERSION),
    publish: z.literal(true),
    model: z.boolean(),
    commercial: z.boolean(),
  }),
});
export type Submission = z.input<typeof Submission>;

export const Deletion = z.object({
  code: z.string().regex(DELETE_CODE).refine((code) => z.iso.date().safeParse(codeDay(code)).success),
  token: z.string().max(2048),
});
