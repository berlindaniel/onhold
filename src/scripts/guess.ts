/** Plays Guess.astro: deals five rounds, shows each answer with its source, and keeps the best game in the browser. */
import { deal, type Player, type Round } from '../lib/rounds.ts';
import { keep, recall } from './kept.ts';

const root = document.querySelector<HTMLElement>('[data-game]')!;
const part = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
const all = JSON.parse(part('players').textContent!) as (Player & { logo: string | null })[];
const dots = [...root.querySelectorAll<HTMLElement>('.game__dots li')];
const WHO = { person: 'a person', menu: 'a menu', ai: 'AI' };
const logoOf = (slug: string) => all.find((p) => p.slug === slug)!.logo;
let rounds: Round[] = [];
let at = 0;
let hits = 0;

const question = (r: Round) => (r.kind === 'who' ? `Who answers first when you call ${r.company.name}?`
  : r.kind === 'reach' ? 'Which company makes it easier to reach a person?'
  : 'Which company gave customers money back more often after a federal complaint?');
const fact = (r: Round, slug: string) => {
  if (r.kind === 'who') return '';
  const company = r.pair.find((p) => p.slug === slug)!;
  return r.kind === 'reach' ? `Availability Score ${company.score}` : `${company.money}% of complaints`;
};
/** The answer in a sentence of its own, and the place on the site that shows the fact. */
function told(r: Round): [string, string] {
  if (r.kind === 'who') return [`${WHO[r.answer][0].toUpperCase()}${WHO[r.answer].slice(1)} answers first when you call ${r.company.name}.`, `c/${r.company.slug}/#who`];
  const [best, other] = r.pair[0].slug === r.answer ? r.pair : [r.pair[1], r.pair[0]];
  return r.kind === 'reach'
    ? [`${best.name} makes it easier to reach a person than ${other.name}.`, `c/${best.slug}/#availability`]
    : [`${best.name} gave money back after ${best.money}% of complaints, and ${other.name} after ${other.money}%.`, `c/${best.slug}/#record`];
}
function choices(r: Round): Node[] {
  if (r.kind === 'who') return [part<HTMLTemplateElement>('who').content.cloneNode(true)];
  return r.pair.map((company) => {
    const button = (part<HTMLTemplateElement>('pair').content.cloneNode(true) as DocumentFragment).querySelector('button')!;
    const logo = logoOf(company.slug);
    button.dataset.pick = company.slug;
    button.querySelector('.choice__logo')!.append(logo ? Object.assign(new Image(), { src: logo, alt: '' }) : Object.assign(document.createElement('span'), { textContent: company.name[0] }));
    button.querySelector('.choice__name')!.textContent = company.name;
    return button;
  });
}
const buttons = () => [...part('choices').querySelectorAll<HTMLButtonElement>('button')];

function ask(focus = true) {
  const round = rounds[at];
  dots.forEach((dot, i) => dot.toggleAttribute('data-now', i === at));
  part('question').textContent = question(round);
  part('choices').replaceChildren(...choices(round));
  part('reveal').hidden = true;
  if (focus) part('question').focus({ preventScroll: true });
}
function answer(pick: HTMLButtonElement) {
  const round = rounds[at];
  const right = pick.dataset.pick === round.answer;
  hits += Number(right);
  dots[at].dataset.hit = right ? 'yes' : 'no';
  for (const button of buttons()) {
    const mine = button.dataset.pick!;
    button.disabled = true;
    button.toggleAttribute('data-right', mine === round.answer);
    button.toggleAttribute('data-wrong', button === pick && !right);
    button.querySelector('.choice__fact')!.textContent = fact(round, mine) || (mine === round.answer ? 'Right answer' : button === pick ? 'Your guess' : '');
  }
  const [words, place] = told(round);
  part('verdict').textContent = right ? 'Correct.' : 'Incorrect.';
  part('said').textContent = words;
  part<HTMLAnchorElement>('proof').href = `${root.dataset.home}${place}`;
  part('on').textContent = at === rounds.length - 1 ? 'See your score' : 'Next';
  part('reveal').hidden = false;
  part('on').focus({ preventScroll: true });
}
function best() {
  const score = recall<number>('game');
  part('best').hidden = !score;
  part('best').textContent = `Best game: ${score} of ${dots.length}`;
}
function play(focus = true) {
  rounds = deal(all);
  at = hits = 0;
  for (const dot of dots) delete dot.dataset.hit;
  part('end').hidden = true;
  part('round').hidden = false;
  best();
  ask(focus);
}
function finish() {
  keep('game', Math.max(hits, recall<number>('game') ?? 0));
  best();
  for (const dot of dots) dot.removeAttribute('data-now');
  part('score').textContent = `You got ${hits} of ${rounds.length} right.`;
  part('round').hidden = true;
  part('end').hidden = false;
  part('score').focus({ preventScroll: true });
}

part('choices').addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button');
  if (button && !button.disabled) answer(button);
});
part('on').addEventListener('click', () => { if (++at < rounds.length) ask(); else finish(); });
part('again').addEventListener('click', () => play());
root.hidden = false;
play(false);
