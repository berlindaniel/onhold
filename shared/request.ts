/** A company someone wants on Onhold. Read by the request form, the intake Worker and the tests. */
import { z } from 'zod';

export const NAME_MAX = 80;
export const SITE_MAX = 200;

export const CompanyRequest = z.object({
  /** chosen by the sender, so that sending twice counts once */
  id: z.uuid(),
  name: z.string().trim().min(2).max(NAME_MAX),
  /** the company's website, if they gave one */
  site: z.string().trim().max(SITE_MAX),
  /** the bot test's token */
  token: z.string().max(2048),
});
