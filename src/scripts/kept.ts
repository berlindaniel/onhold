/**
 * What stays in the visitor's own browser between visits: the hold clock, their answers to the debate, the best game,
 * the waits they reported and the reports they filed lately (filed.ts). The answers are counted on the server as well
 * (debate.ts). The privacy page lists it all and can clear it.
 */
export const KEPT = { clock: 'onhold:clock', debate: 'onhold:debate', game: 'onhold:game', sent: 'onhold:sent', reports: 'onhold:reports' } as const;
type Name = keyof typeof KEPT;

export function recall<T>(name: Name): T | null {
  try {
    return JSON.parse(localStorage.getItem(KEPT[name]) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
export function keep(name: Name, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(KEPT[name]);
    else localStorage.setItem(KEPT[name], JSON.stringify(value));
  } catch { /* storage is off or full: it lasts as long as the page does */ }
}

/** Runs now, then every `ms` while the page is in view, and at once when the visitor comes back to it. */
export function whileSeen(ms: number, run: () => void) {
  run();
  setInterval(() => { if (document.visibilityState === 'visible') run(); }, ms);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run(); });
}
