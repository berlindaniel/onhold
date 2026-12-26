/** One answer in the AI debate, as the site sends it. Read by the site, the intake Worker and the tests. */
import { z } from 'zod';

/** The questions, in src/lib/debate.ts. A new one needs the intake Worker deployed before the site. */
export const TOPIC_IDS = ['rather', 'motive', 'cancel', 'always', 'pay', 'tell'] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

export const Vote = z.object({
  /** chosen by the sender, so that sending twice counts once */
  id: z.uuid(),
  topic: z.enum(TOPIC_IDS),
  /** they chose the first of the two answers, the one a survey's share counts */
  first: z.boolean(),
  /** the bot test's token */
  token: z.string().max(2048),
});
export type Vote = z.infer<typeof Vote>;
