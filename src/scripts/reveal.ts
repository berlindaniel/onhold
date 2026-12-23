/** A link to something inside a closed fold opens the fold first. */
function reveal() {
  const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (!target) return;
  const folds: HTMLDetailsElement[] = [];
  for (let fold = target.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) folds.push(fold);
  if (!folds.length) return;
  // No unrolling here: the target must have its final place before the page scrolls to it.
  // The browser may have opened the fold already, so scroll in either case.
  for (const fold of folds) {
    fold.classList.add('fold--now');
    fold.open = true;
  }
  target.scrollIntoView({ block: 'start' });
  requestAnimationFrame(() => requestAnimationFrame(() => folds.forEach((fold) => fold.classList.remove('fold--now'))));
}
addEventListener('hashchange', reveal);
// Following the same link twice does not change the hash, so listen for the click as well.
document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest?.('a[href^="#"]');
  if (link && link.getAttribute('href') === location.hash) reveal();
});
reveal();
