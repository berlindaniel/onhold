/** A square picture of the visitor's own wait, drawn in their browser from the report they just sent. It leaves only if they share it. */
import type { Answers } from './report-answers.ts';

const SIZE = 1080;
const INK = '#14130f';
const YELLOW = '#ffd447';
const FACE = '"M PLUS Rounded 1c", ui-rounded, system-ui, sans-serif';

/** The large words, and the line under them. */
export function headline(company: string, reached: boolean, minutes: number | null): [string, string] {
  if (!reached) return ['No person', `reached at ${company}`];
  const wait = minutes ?? 0;
  const hours = Math.floor(wait / 60);
  const words = wait >= 1440 ? 'A day' : wait === 0 ? 'No wait' : hours ? `${hours} hr${wait % 60 ? ` ${wait % 60} min` : ''}` : `${wait} min`;
  return [words, `to reach a person at ${company}`];
}

async function draw(canvas: HTMLCanvasElement, [large, small]: [string, string], bot: number, reached: boolean) {
  await Promise.all([800, 700].map((weight) => document.fonts.load(`${weight} 100px ${FACE}`, `${large}${small}`)));
  const c = canvas.getContext('2d')!;
  canvas.width = canvas.height = SIZE;
  /** The largest size, up to `most`, at which the words fit between the bars. */
  const fit = (words: string, weight: number, most: number) => {
    let size = most;
    do c.font = `${weight} ${size}px ${FACE}`; while (c.measureText(words).width > 740 && (size -= 4) > 28);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  box(0, 0, SIZE, SIZE, 0, '#ffffff');
  // the two bars of the pause mark hold the words, as on the home page
  for (const x of [72, SIZE - 72 - 44]) box(x, 250, 44, 580, 22, INK);
  box(72, 72, 88, 88, 33, YELLOW);
  for (const x of [98, 122]) box(x, 94, 12.5, 44, 6.2, INK);
  c.textBaseline = 'alphabetic';
  c.fillStyle = INK;
  c.font = `800 60px ${FACE}`;
  c.fillText('Onhold', 184, 137);
  c.textAlign = 'center';
  fit(large, 800, 230);
  c.fillText(large, SIZE / 2, 510);
  fit(small, 700, 54);
  c.fillText(small, SIZE / 2, 610);
  // black is the bot's part and yellow the person's, as on the report itself
  c.save();
  c.beginPath();
  c.roundRect(180, 690, 720, 44, 22);
  c.clip();
  box(180, 690, 720, 44, 0, reached ? YELLOW : '#dcd8cd');
  box(180, 690, 7.2 * bot, 44, 0, INK);
  c.restore();
  c.fillStyle = INK;
  c.font = `700 36px ${FACE}`;
  c.fillText(`${bot}% bot or menu`, SIZE / 2, 800);
  c.font = `800 42px ${FACE}`;
  c.fillText('onhold.fyi', SIZE / 2, 980);
}

export async function sharePicture(root: HTMLElement, answers: Answers) {
  const canvas = root.querySelector('canvas')!;
  const company = answers.companyName();
  const reached = answers.read('reached_human') === true;
  const bot = Number(answers.read('ai_share'));
  const words = headline(company, reached, answers.read('minutes_to_human') as number | null);
  try {
    await draw(canvas, words, bot, reached);
  } catch {
    return;  // the receipt is complete without a picture
  }
  const line = `${words.join(' ')}. ${bot}% bot or menu.`;
  canvas.setAttribute('aria-label', line);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  const file = new File([blob], `onhold-${answers.read('company')}.png`, { type: 'image/png' });
  const share = root.querySelector<HTMLButtonElement>('[data-picture-share]')!;
  // the link goes in the text: some apps drop a separate address when there is a file
  const data = { files: [file], text: `${line} ${location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}/c/${answers.read('company')}/` };
  share.hidden = !navigator.canShare?.(data);
  // closing the share menu is no error
  share.addEventListener('click', () => void navigator.share(data).catch(() => {}));
  root.querySelector('[data-picture-save]')!.addEventListener('click', () => {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    link.click();
    URL.revokeObjectURL(link.href);
  });
  root.hidden = false;
}
