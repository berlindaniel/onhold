/**
 * How to use Onhold acts out its steps. Every picture is drawn in its final state, so it says the same without this
 * script and with reduced motion. Here each one gets the way there: it waits at its first moment, plays once when it
 * comes into view, and again when asked. Nothing loops, and none runs longer than five seconds.
 */
type Look = Record<string, string | number>;
/** at which moment, for how long, to which look */
type Move = [at: number, ms: number, to: Look];

const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const GLIDE = 'cubic-bezier(0.65, 0, 0.35, 1)';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

class Stage {
  acts: Animation[] = [];
  private presses: Move[] = [];
  private hand: HTMLElement | null;
  constructor(readonly root: HTMLElement, private total: number) {
    this.hand = root.querySelector('[data-hand]');
  }
  all = (part: string) => [...this.root.querySelectorAll<HTMLElement>(`[data-${part}]`)];
  one = (part: string) => this.all(part)[0];

  /** One element through its moves. Before the first it has the look `from`; after the last it is as the page draws it. */
  track(el: Element, from: Look, moves: Move[], easing = OUT) {
    const frames: Keyframe[] = [{ ...from, offset: 0 }];
    let look = from;
    for (const [at, ms, to] of moves) {
      frames.push({ ...look, offset: at / this.total, easing });
      look = { ...look, ...to };
      frames.push({ ...look, offset: (at + ms) / this.total });
    }
    frames.push({ ...look, offset: 1 });
    const act = el.animate(frames, { duration: this.total, fill: 'backwards' });
    act.pause();
    this.acts.push(act);
  }
  /** Comes in where it stands. */
  arrive(el: Element, at: number) {
    this.track(el, { opacity: 0, translate: '0 10px' }, [[at, 380, { opacity: 1, translate: '0 0' }]]);
  }
  /** Gives way under the pointer. */
  give(el: Element, at: number) {
    this.track(el, { scale: 1 }, [[at, 90, { scale: 0.94 }], [at + 90, 220, { scale: 1 }]]);
  }
  /** Where the tip of the pointer goes to touch an element. */
  private spot(el: Element): string {
    const home = this.hand!.parentElement!.getBoundingClientRect();
    const { left, top, width, height } = el.getBoundingClientRect();
    // a drawing of a tap has a pointer of its own, which shows the place
    if (el.matches('.tap__hand')) return `${left - home.left}px ${top - home.top}px`;
    return `${left - home.left + Math.min(width * 0.62, width - 14)}px ${top - home.top + height * 0.6}px`;
  }
  /** The pointer goes from one element to the next, and presses each one at the given moment. */
  point(stops: [el: Element, press: number][], travel = 560) {
    const hand = this.hand!;
    const { width, height } = hand.parentElement!.getBoundingClientRect();
    const first = stops[0][1] - travel - 80;
    const gone = stops.at(-1)![1] + 520;
    this.track(hand, { translate: `${width * 0.72}px ${height * 0.86}px` }, stops.map(([el, press]) => [press - travel - 80, travel, { translate: this.spot(el) }]), GLIDE);
    this.track(hand, { opacity: 0 }, [[first, 160, { opacity: 1 }], [gone, 240, { opacity: 0 }]]);
    const presses = stops.map(([, press]) => press);
    this.track(hand.querySelector('svg')!, { scale: 1 }, presses.flatMap((at): Move[] => [[at, 90, { scale: 0.84 }], [at + 90, 200, { scale: 1 }]]));
    this.track(hand.querySelector('[data-press]')!, { opacity: 0, scale: 0.2 }, presses.flatMap((at): Move[] => [[at, 1, { opacity: 0.9, scale: 0.2 }], [at + 1, 380, { opacity: 0, scale: 1 }]]));
  }
}

const SHOWS: Record<string, { ms: number; act(stage: Stage): void }> = {
  /** A name is typed, the list narrows to it, and its page opens. */
  find: {
    ms: 5000,
    act(s) {
      const [field, list, found, logo, guides] = ['field', 'list', 'found', 'to-logo', 'guides'].map(s.one);
      const others = s.all('other');
      const letters = s.all('letter');
      const typed = 1150 + letters.length * 95;
      const up = others.length ? found.offsetTop - others[0].offsetTop : 0;
      s.track(s.one('hint'), { opacity: 1 }, [[1100, 1, { opacity: 0 }]]);
      letters.forEach((letter, i) => s.track(letter, { opacity: 0 }, [[1100 + i * 95, 1, { opacity: 1 }]]));
      s.track(field, { borderColor: 'var(--edge)' }, [[860, 120, { borderColor: 'var(--ink)' }], [2760, 160, { borderColor: 'var(--edge)' }]]);
      s.track(list, { opacity: 0, height: `${list.offsetHeight}px` }, [
        [900, 160, { opacity: 1 }],
        [1420, 420, { height: `${list.offsetHeight - up}px` }],
        [2740, 140, { opacity: 0 }],
      ]);
      for (const other of others) s.track(other, { opacity: 1 }, [[1400, 160, { opacity: 0 }]]);
      s.track(found, { translate: '0 0', backgroundColor: 'transparent' }, [
        [1420, 420, { translate: `0 ${-up}px` }],
        [Math.max(typed, 2140), 120, { backgroundColor: 'var(--paper-2)' }],
      ]);
      // the mark travels from the list to the head of the page, as it does between the real pages
      const from = found.querySelector('.logo')!.getBoundingClientRect();
      const to = logo.getBoundingClientRect();
      const start = `${from.left + from.width / 2 - to.left - to.width / 2}px ${from.top - up + from.height / 2 - to.top - to.height / 2}px`;
      s.track(logo, { opacity: 0, translate: start, scale: from.height / to.height }, [
        [2740, 1, { opacity: 1 }],
        [2760, 520, { translate: '0 0', scale: 1 }],
      ]);
      s.all('after').forEach((el, i) => s.arrive(el, 2980 + i * 90));
      s.track(guides, { backgroundColor: 'var(--paper-0)', color: 'var(--ink)' }, [[4240, 80, { backgroundColor: 'var(--ink)', color: 'var(--paper-0)' }]]);
      s.give(guides, 4220);
      s.point([[field, 860], [others[0] ?? found, 2620], [guides, 4220]]);
    },
  },

  /** Each tap of a guide lights up in its turn, is made, and gets its tick. */
  guide: {
    ms: 4800,
    act(s) {
      const steps = s.all('tapstep');
      const press = (i: number) => 1100 + i * 1350;
      steps.forEach((step, i) => {
        if (i > 0) s.track(step, { opacity: 0.28 }, [[press(i) - 860, 260, { opacity: 1 }]]);
        s.track(step.querySelector('[data-tick]')!, { opacity: 0, scale: 0.3 }, [[press(i) + 140, 320, { opacity: 1, scale: 1 }]]);
        const button = step.querySelector('.tap__button');
        const hand = step.querySelector('.tap__hand');
        if (button) s.give(button, press(i));
        // the drawing has a pointer of its own: it takes over where the moving one leaves
        if (hand) s.track(hand, { opacity: 0 }, [[press(i) + 380, 120, { opacity: 1 }]]);
      });
      s.point(steps.map((step, i) => [step.querySelector('.tap__hand') ?? step.querySelector('[data-target]')!, press(i)]));
    },
  },

  /** A question shows once the one before it is answered. */
  report: {
    ms: 4000,
    act(s) {
      const asks = s.all('q');
      const targets = s.all('target');
      const press = [900, 1950, 3050];
      asks.forEach((ask, i) => { if (i > 0) s.arrive(ask, press[i - 1] + 220); });
      targets.forEach((target, i) => {
        if (!target.matches('.chip')) return;
        s.give(target, press[i]);
        s.track(target, { backgroundColor: 'var(--paper-1)', color: 'var(--ink-2)' }, [[press[i], 160, { backgroundColor: 'var(--ink)', color: 'var(--paper-0)' }]]);
      });
      s.all('star').forEach((star, i) => {
        s.track(star, { fill: 'var(--paper-0)', stroke: 'var(--edge)', scale: 1 }, [[press[2] + i * 45, 200, { fill: 'var(--fill)', stroke: 'var(--fill)', scale: 1.14 }], [press[2] + 200 + i * 45, 220, { scale: 1 }]]);
      });
      s.point(targets.map((target, i) => [target, press[i]]));
    },
  },

  /** One report travels: checked, then first on the page, then read. */
  trip: {
    ms: 4600,
    act(s) {
      const slips = s.all('slip');
      const slip = s.one('traveller');
      const home = s.root.getBoundingClientRect();
      // it travels level, at the height of its place on the company's page
      const row = slips[1].getBoundingClientRect();
      const y = row.top - home.top + (row.height - slip.offsetHeight) / 2;
      const stops = slips.map((el) => {
        const { left, width } = el.getBoundingClientRect();
        return `${left - home.left + (width - slip.offsetWidth) / 2}px ${y}px`;
      });
      const lands = [200, 2180, 3700];
      s.track(slips[0], { opacity: 0, translate: '0 -8px' }, [[lands[0], 380, { opacity: 1, translate: '0 0' }]]);
      s.track(s.one('stamp'), { opacity: 0, scale: 1.7 }, [[820, 300, { opacity: 1, scale: 1 }]]);
      s.track(slip, { opacity: 0, translate: stops[0] }, [
        [1380, 120, { opacity: 1 }],
        [1500, 680, { translate: stops[1] }],
        [lands[1], 120, { opacity: 0 }],
        [2860, 120, { opacity: 1 }],
        [3000, 700, { translate: stops[2] }],
        [lands[2], 120, { opacity: 0 }],
      ], GLIDE);
      // the reports already there make room at the top
      s.track(s.one('below'), { translate: '0 -21px' }, [[lands[1] - 260, 420, { translate: '0 0' }]]);
      for (const i of [1, 2]) s.track(slips[i], { opacity: 0 }, [[lands[i], 120, { opacity: 1 }]]);
      s.track(s.one('smile'), { opacity: 0 }, [[lands[2] + 160, 240, { opacity: 1 }]]);
      s.all('stop').forEach((text, i) => s.track(text, { color: 'var(--ink-3)' }, [[lands[i], 260, { color: 'var(--ink)' }]]));
    },
  },
};

/**
 * The steps arrive one after another, each when the page gets to it. How a step arrives is in how.astro; until then it
 * is waiting. The first is there from the start. `there` tells the screen in a step when it can begin.
 */
const there = new Map<Element, Promise<void>>();
const ARRIVAL = 1300;
{
  const steps = [...document.querySelectorAll<HTMLElement>('.step')];
  const show = new Map<Element, () => void>();
  let free = performance.now() + ARRIVAL;
  // 35% up from the bottom of the window, where the end of the path is
  const reached = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      reached.unobserve(target);
      // two steps in a tall window still come one at a time
      const wait = Math.max(0, free - performance.now());
      free = performance.now() + wait + ARRIVAL * 0.6;
      setTimeout(show.get(target)!, wait);
    }
  }, { rootMargin: '0px 0px -35% 0px' });
  steps.forEach((step, i) => {
    there.set(step, new Promise((done) => {
      const arrive = () => {
        step.classList.remove('is-waiting');
        setTimeout(done, calm.matches ? 0 : ARRIVAL);
      };
      if (i === 0 || calm.matches) return arrive();
      step.classList.add('is-waiting');
      show.set(step, arrive);
      reached.observe(step);
    }));
  });
  calm.addEventListener('change', () => { if (calm.matches) show.forEach((arrive) => arrive()); });
}

for (const root of document.querySelectorAll<HTMLElement>('[data-show]')) {
  const { ms, act } = SHOWS[root.dataset.show!];
  const again = root.querySelector<HTMLButtonElement>('[data-again]');
  let stage: Stage | null = null;
  let seen = false;

  /** Measures where things stand, and gets every move ready from there. */
  function prepare() {
    stage?.acts.forEach((a) => a.cancel());
    stage = new Stage(root, ms);
    act(stage);
  }
  function play() {
    prepare();
    seen = true;
    stage!.acts.forEach((a) => a.play());
  }
  const rest = () => { stage?.acts.forEach((a) => a.cancel()); stage = null; };

  if (!calm.matches) prepare();
  if (again) {
    again.hidden = calm.matches;
    again.addEventListener('click', play);
  }
  const view = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || seen || calm.matches) return;
    view.disconnect();
    // its step has arrived, and the letters are in their own typeface before anything is measured
    Promise.all([document.fonts.ready, there.get(root.closest('.step')!)]).then(() => { if (!seen && !calm.matches) play(); });
  }, { threshold: 0.6 });
  view.observe(root);
  // a new width moves everything: what has played stands still, what waits is measured when it starts
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return;
    width = innerWidth;
    if (seen) rest();
  });
  calm.addEventListener('change', () => {
    if (again) again.hidden = calm.matches;
    if (calm.matches) rest();
  });
}

export {};
