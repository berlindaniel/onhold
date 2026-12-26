/**
 * The questions people disagree on about AI in customer service. A visitor answers, then sees where everyone stands: a
 * published survey to start with, moved by the answers on Onhold (src/lib/poll.ts). Every figure was read on the page it
 * links to (2026-12-25), and the source names the company that ran or paid for the survey.
 */
import type { TopicId } from '../../shared/vote.ts';

interface Source { text: string; url: string }
export interface Topic {
  id: TopicId;
  question: string;
  /** the first one is the answer that the share counts */
  answers: [string, string];
  /** percent of people in a published survey who chose the first answer */
  survey: { share: number; source: Source } | null;
  /** follows the percentage */
  result: string;
  /** what is happening in the world about it */
  news?: { text: string; source: Source };
}

const KINSTA: Source = { text: 'Kinsta survey of 1,011 people, 2025', url: 'https://kinsta.com/blog/ai-vs-human-customer-service/' };

export const TOPICS: Topic[] = [
  {
    id: 'rather',
    question: 'Would you rather wait longer for a person than get an instant answer from AI?',
    answers: ['Wait for a person', 'Take the AI answer'],
    survey: { share: 46, source: { text: 'Annie survey of 1,200 people, 2026', url: 'https://menafn.com/1112131330/46-Of-Americans-Would-Rather-Wait-Longer-For-A-Human-Than-Get-An-Instant-AI-Answer-Study-Finds' } },
    result: 'would rather wait longer for a person.',
  },
  {
    id: 'motive',
    question: 'Why do companies use AI for customer service?',
    answers: ['To save money', 'To serve you better'],
    survey: { share: 81, source: KINSTA },
    result: 'believe companies mainly use AI to save money.',
  },
  {
    id: 'cancel',
    question: 'Would you cancel a service because AI runs its customer service?',
    answers: ['Yes, I’d cancel', 'No, I’d stay'],
    survey: { share: 50, source: KINSTA },
    result: 'would cancel a service over AI customer service.',
  },
  {
    id: 'always',
    question: 'Should companies always have to offer you a person?',
    answers: ['Yes, always', 'No'],
    survey: { share: 89, source: KINSTA },
    result: 'think companies should always offer a person.',
  },
  {
    id: 'pay',
    question: 'Would you pay extra to talk to a person?',
    answers: ['Yes, I’d pay', 'No'],
    survey: { share: 42, source: KINSTA },
    result: 'would pay extra to reach a person.',
  },
  {
    id: 'tell',
    question: 'Should companies have to tell you when you’re talking to AI?',
    answers: ['Yes', 'No'],
    survey: null,
    result: 'think companies should have to tell you when you’re talking to AI.',
    news: {
      text: 'A bill introduced in the US Senate in 2025 would require call centers to say when they use AI.',
      source: { text: 'Senator Gallego, July 30, 2025', url: 'https://www.gallego.senate.gov/news/press-releases/gallego-justice-introduce-bipartisan-bill-to-protect-americans-access-to-quality-customer-service-preserve-u-s-jobs/' },
    },
  },
];
