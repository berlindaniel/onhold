/** A link to something inside a closed fold opens the fold first. */
function reveal() {
  const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (!target) return;
  let moved = false;
  for (let fold = target.closest('details'); fold; fold = fold.parentElement?.closest('details') ?? null) {
    if (!fold.open) moved = fold.open = true;
  }
  if (moved) target.scrollIntoView({ block: 'start' });
}
addEventListener('hashchange', reveal);
// Following the same link twice does not change the hash, so listen for the click as well.
document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest?.('a[href^="#"]');
  if (link && link.getAttribute('href') === location.hash) reveal();
});
reveal();
