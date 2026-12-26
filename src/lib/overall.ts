/**
 * The Overall Score, 0 to 100: one absolute number per company, by fixed weights (owner's request, 2026-12-25: outcomes
 * first, then availability and speed equally, then everything else). It never depends on how other companies do.
 * Phone status and Route to human are left out, because the Availability Score already counts staffed hours and routes.
 * The public record is left out, because only some industries have one.
 */
import { WAIT_POOR, good } from './scale.ts';

/** The weights add up to 100. Our Methods prints this list. */
export const OVERALL_PARTS = [
  { id: 'outcomes', label: 'Outcomes', max: 40, rule: 'Half comes from the Quality score and half from the share of problems that were fixed.' },
  { id: 'availability', label: 'Availability', max: 25, rule: 'The Availability Score.' },
  { id: 'speed', label: 'Speed', max: 25, rule: `The wait for a person. No wait earns every point, and ${WAIT_POOR} minutes or more earns 0.` },
  { id: 'human', label: 'Human help', max: 5, rule: 'How much of the help came from people instead of menus, bots and AI.' },
  { id: 'first', label: 'Who answers first', max: 5, rule: 'A person earns every point, a menu earns half and AI earns 0. We average phone and chat. If neither is confirmed, it earns 0.' },
] as const;

export interface OverallInput {
  /** average rating, 1 to 5 */
  quality: number | null;
  /** share of problems fixed, 0 to 100 */
  resolved: number | null;
  /** 0 to 100 */
  availability: number | null;
  /** minutes */
  speed: number | null;
  /** share of the help that came from people, 0 to 100 */
  human: number | null;
  /** 0 = a person answers first, 100 = an AI does; null when no source says */
  automationFirst: number | null;
}

const share = (value: number) => Math.min(100, Math.max(0, value)) / 100;

/** Points per part, not rounded. Null when a figure is missing: the weights never shift to cover for it. */
export function overallPoints({ quality, resolved, availability, speed, human, automationFirst }: OverallInput): number[] | null {
  if (quality === null || resolved === null || availability === null || speed === null || human === null) return null;
  const reached = [
    (share(good.rating(quality)) + share(resolved)) / 2,
    share(availability),
    share(good.wait(speed)),
    share(human),
    automationFirst === null ? 0 : 1 - share(automationFirst),
  ];
  return OVERALL_PARTS.map(({ max }, i) => reached[i] * max);
}
export const sum = (points: number[]) => points.reduce((a, b) => a + b, 0);
/** Points as printed: one decimal, and none when it is 0. */
export const points = (value: number) => String(Number(value.toFixed(1)));
