/** The black capsule on the chosen option slides to the next one. Without this script the option is simply filled. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');

for (const seg of document.querySelectorAll<HTMLElement>('.seg')) {
  const buttons = [...seg.querySelectorAll<HTMLButtonElement>('.seg__btn')];
  if (!buttons.some((b) => b.hasAttribute('aria-pressed'))) continue;
  const thumb = document.createElement('span');
  thumb.className = 'seg__thumb';
  thumb.setAttribute('aria-hidden', 'true');
  const labels = buttons.map((b) => {
    const label = document.createElement('span');
    label.textContent = b.textContent;
    return label;
  });
  thumb.append(...labels);

  function place(slide = false) {
    const on = buttons.find((b) => b.getAttribute('aria-pressed') === 'true');
    if (!on || !on.offsetWidth) return;
    const last = buttons.at(-1)!;
    const width = last.offsetLeft + last.offsetWidth;
    thumb.style.transition = slide ? '' : 'none';
    thumb.style.width = `${width}px`;
    thumb.style.clipPath = `inset(4px ${width - on.offsetLeft - on.offsetWidth}px 4px ${on.offsetLeft}px round 999px)`;
    labels.forEach((label, i) => {
      label.style.left = `${buttons[i].offsetLeft}px`;
      label.style.width = `${buttons[i].offsetWidth}px`;
    });
    // on a narrow screen the tabs scroll sideways: keep the chosen one in sight
    if (seg.scrollWidth > seg.clientWidth) {
      seg.scrollTo({ left: on.offsetLeft - (seg.clientWidth - on.offsetWidth) / 2, behavior: slide && !calm.matches ? 'smooth' : 'instant' });
    }
  }
  seg.classList.add('seg--slides');
  seg.append(thumb);
  place();
  new MutationObserver(() => place(true)).observe(seg, { subtree: true, attributeFilter: ['aria-pressed'] });
  // a first layout, a late font or a new width puts the capsule in place without a slide
  const settled = new ResizeObserver(() => place());
  for (const button of buttons) settled.observe(button);
  settled.observe(seg);
}
