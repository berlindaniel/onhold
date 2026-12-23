/** Top-bar company finder: pick or type a name, press Enter, land on its page. */
interface JumpTarget { name: string; full: string; url: string }
const targets: JumpTarget[] = (window as unknown as { __onholdJump?: JumpTarget[] }).__onholdJump ?? [];
const form = document.querySelector<HTMLFormElement>('[data-jump]');
const input = form?.querySelector<HTMLInputElement>('input');

function find(query: string): JumpTarget | undefined {
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return (
    targets.find((t) => t.name.toLowerCase() === q || t.full.toLowerCase() === q) ??
    targets.find((t) => t.name.toLowerCase().startsWith(q) || t.full.toLowerCase().startsWith(q)) ??
    targets.find((t) => t.full.toLowerCase().includes(q))
  );
}

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const hit = find(input!.value);
  if (hit) window.location.href = hit.url;
  else input!.setCustomValidity('No company by that name yet');
  input!.reportValidity();
});
input?.addEventListener('input', (event) => {
  input.setCustomValidity('');
  // Picking a suggestion replaces the whole value in one step; typing does not. Only a pick navigates.
  const picked = (event as InputEvent).inputType === 'insertReplacementText' || !(event as InputEvent).inputType;
  const exact = targets.find((t) => t.name === input.value);
  if (picked && exact && !document.querySelector('[data-chart]')) window.location.href = exact.url;
  document.dispatchEvent(new CustomEvent('onhold:search', { detail: input.value }));
});
