/**
 * The guessing game. Every answer is a fact that is already on the site: who picks up the phone, the Availability Score,
 * or how often a complaint to the CFPB ended with money back. Sample figures never become a question.
 */
import type { Company } from './data.ts';

export interface Player {
  slug: string;
  name: string;
  /** who answers the main number first, where a source says so */
  phone: 'person' | 'menu' | 'ai' | null;
  score: number;
  /** percent of federal complaints closed with money, for banks and payment apps */
  money: number | null;
}
export type Kind = 'who' | 'reach' | 'money';
export type Round =
  | { kind: 'who'; company: Player; answer: NonNullable<Player['phone']> }
  | { kind: 'reach' | 'money'; pair: [Player, Player]; answer: string };

/** Two companies this close are a coin toss, not a question. */
export const APART = { reach: 15, money: 4 };
const ORDER: Kind[] = ['who', 'reach', 'money', 'who', 'reach'];
export const ROUNDS = ORDER.length;

export const players = (all: Company[]): Player[] => all.map((c) => ({
  slug: c.facts.slug,
  name: c.facts.shortName,
  phone: c.door.phone === 'person' || c.door.phone === 'menu' || c.door.phone === 'ai' ? c.door.phone : null,
  score: c.reach.score,
  money: c.record?.cfpb?.monetaryReliefRate == null ? null : Math.round(c.record.cfpb.monetaryReliefRate * 1000) / 10,
}));

/** One game: the kinds in a fixed order, and no company twice. `random` gives 0 to 1. */
export function deal(all: Player[], random: () => number = Math.random): Round[] {
  const used = new Set<string>();
  const draw = (from: Player[]) => {
    const free = from.filter((p) => !used.has(p.slug));
    const one = free[Math.floor(random() * free.length)];
    if (one) used.add(one.slug);
    return one;
  };
  return ORDER.flatMap((kind): Round[] => {
    if (kind === 'who') {
      // the two answers come up equally often, so nobody wins by always picking the same one
      const answer = random() < 0.5 ? 'menu' : 'ai';
      const company = draw(all.filter((p) => p.phone === answer)) ?? draw(all.filter((p) => p.phone));
      return company ? [{ kind, company, answer: company.phone! }] : [];
    }
    const value = (p: Player) => (kind === 'reach' ? p.score : p.money ?? 0);
    const field = kind === 'reach' ? all : all.filter((p) => p.money !== null);
    const apart = (a: Player, b: Player) => Math.abs(value(a) - value(b)) >= APART[kind];
    const first = draw(field.filter((p) => field.some((q) => !used.has(q.slug) && apart(p, q))));
    const second = first && draw(field.filter((p) => apart(first, p)));
    if (!first || !second) return [];
    return [{ kind, pair: random() < 0.5 ? [first, second] : [second, first], answer: value(first) > value(second) ? first.slug : second.slug }];
  });
}
