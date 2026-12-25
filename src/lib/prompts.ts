/**
 * Ready-made requests for an AI agent, built from a company's cited facts by one template.
 * The text is shown in full before anything is opened, and the visitor can change it.
 */
import type { CompanyFile } from '../../pipeline/schema.ts';
import { personRoutes } from './guide.ts';

/** `q` takes the prompt in the link. A service without such a link gets the prompt on the clipboard. Not documented by the services: check when one changes. */
export const AI_AGENTS = [
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', q: true },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/new', q: true },
  { id: 'grok', name: 'Grok', url: 'https://grok.com/', q: true },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai/search', q: true },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', q: false },
] as const;
export const agentLink = (agent: { url: string; q: boolean }, prompt: string) => (agent.q ? `${agent.url}?q=${encodeURIComponent(prompt)}` : agent.url);

export function prompts(f: CompanyFile): { label: string; text: string }[] {
  const phone = f.phones.find((p) => p.primary);
  const routes = personRoutes(f).slice(0, 3).map((r) => `- ${r.tierLabel}: ${[r.title, r.detail, r.tip].filter(Boolean).join(' / ')}`);
  const build = (goal: string, facts: string[]) => [
    `Help me with ${f.name} customer service in the US.`,
    `Goal: ${goal}`,
    `Published facts as of ${f.checkedAt}:`,
    ...facts,
    'First ask me for missing details. Then give me:',
    '1. Steps in order',
    '2. What to have ready',
    `3. A short message to send to ${f.shortName}`,
    '4. Next step if refused',
    `Check current rules on ${f.domain}. Do not ask for passwords or full card numbers.`,
  ].join('\n');
  return [
    ...f.tasks.map((task) => ({
      label: task.label,
      text: build(task.label, [
        ...task.specs.map((row) => `- ${row.label}: ${row.value}`),
        ...(task.url ? [`- Page: ${task.url}`] : []),
        ...(phone ? [`- Phone: ${phone.display}${phone.area ? ` (${phone.area})` : ''}`] : []),
      ]),
    })),
    { label: 'Reach a human', text: build('Reach a human agent', routes) },
  ];
}
