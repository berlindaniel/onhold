/**
 * Rows, or tiles in a grid, that change place travel there. Call before the change; run the returned function after it.
 * Positions are read as they are on screen, so a second change picks the rows up mid-way.
 *
 * `reach` limits how far a row may come from. A filter uses it: the rows in between are gone,
 * so what is left closes up from nearby and the list is never empty.
 */
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** A row can be out of the list by its own attribute or by the styles of a small screen. */
const drawn = (row: HTMLElement) => row.getClientRects().length > 0;

export function flip(rows: HTMLElement[], reach = Infinity): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const before = new Map(rows.map((row) => [row, drawn(row) ? row.getBoundingClientRect() : null]));

  const moving = new Set(rows.filter((row) => row.dataset.moving));

  return () => {
    for (const row of rows) {
      delete row.dataset.moving;
      for (const old of row.getAnimations()) if (old.id === 'flip') old.cancel();
    }
    const moves = rows.filter(drawn).map((row) => ({ row, from: before.get(row)?.top ?? null, left: before.get(row)?.left ?? 0, box: row.getBoundingClientRect() }));
    let order = 0;
    for (const { row, from, left, box } of moves.sort((a, b) => a.box.top - b.box.top)) {
      const seen = (top: number) => top < innerHeight && top + box.height > 0;
      if (!seen(box.top) && !(from !== null && seen(from))) continue;
      const delay = Math.min(order++ * 18, 140);
      let motion: Animation;
      if (from === null) {
        motion = row.animate({ opacity: [0, 1] }, { duration: 220, delay, easing: 'ease-out', fill: 'backwards' });
      } else {
        // what is on screen leaves from exactly where it is, unless a filter closes the list up
        const limit = !seen(from) ? Math.min(reach, innerHeight) : moving.has(row) ? Infinity : reach;
        const far = Math.max(-limit, Math.min(limit, from - box.top));
        const side = left - box.left;
        if (Math.abs(far) < 1 && Math.abs(side) < 1) continue;
        // a row on its way up passes in front of the ones it overtakes
        row.dataset.moving = far > 0 ? 'up' : 'down';
        motion = row.animate({ transform: [`translate(${side}px, ${far}px)`, 'none'] }, { duration: 520, delay, easing: EASE, fill: 'backwards' });
      }
      motion.id = 'flip';
      motion.finished.then(() => delete row.dataset.moving, () => {});
    }
  };
}
