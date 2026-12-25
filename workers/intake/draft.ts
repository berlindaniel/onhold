/**
 * Reads a told story and proposes answers for the report form. One call to Claude, checked by settle() in
 * shared/draft.ts. The story is not stored and not logged.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { ModelDraft, settle, tidy, type Draft } from '../../shared/draft.ts';

/** Reads and sorts well, and costs less than a tenth of a cent a story. */
export const DRAFT_MODEL = 'claude-haiku-5-5';

export interface Listed { slug: string; name: string; shortName: string }

/** The skills in order, then the companies. The same text for every story, so most of it is read from the cache. */
export const systemPrompt = (skills: readonly string[], companies: readonly Listed[]) => [
  ...skills.map((skill) => skill.trim()),
  ['# Companies', '', ...companies.map(({ slug, name, shortName }) => `${slug}: ${name}${name.includes(shortName) ? '' : ` (${shortName})`}`)].join('\n'),
].join('\n\n');

const weekday = (day: string) => new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(Date.parse(day));
export const userPrompt = (story: string, today: string) => `Today is ${weekday(today)} ${today}.\n\n<story>\n${story}\n</story>`;

export async function draft(client: Anthropic, skills: readonly string[], companies: readonly Listed[], told: string, today: string): Promise<Draft> {
  const story = tidy(told);
  const response = await client.messages.parse({
    model: DRAFT_MODEL,
    max_tokens: 6000,
    system: [{ type: 'text', text: systemPrompt(skills, companies), cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: userPrompt(story, today) }],
    output_config: { effort: 'low', format: zodOutputFormat(ModelDraft) },
  });
  if (response.stop_reason !== 'end_turn' || !response.parsed_output) throw new Error(`No draft: ${response.stop_reason}`);
  return settle(response.parsed_output, story, new Map(companies.map((c) => [c.slug, `${c.name} ${c.shortName}`])), today);
}
