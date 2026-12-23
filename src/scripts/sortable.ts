/**
 * Click a column heading to sort by it; click again to reverse.
 *
 *   <table data-sortable>
 *     <th data-sort="num" data-dir="desc"><button class="sorthead" type="button">Reach</button></th>
 *     ...
 *     <td data-v="80">...</td>
 *
 * data-sort is "num" or "text"; data-dir is the direction of the first click (default asc).
 * Each cell gives its sort value in data-v, read at click time so live values sort correctly.
 * Cells with an empty data-v sink to the bottom in both directions.
 * A <select data-sort-for="table-id"> with "column:dir" options drives the same sort
 * where the headings are hidden (the card layout on small screens).
 */
type Dir = 'asc' | 'desc';

function sortTable(table: HTMLTableElement, column: number, dir: Dir) {
  const head = table.tHead!.rows[table.tHead!.rows.length - 1];
  const th = head.cells[column];
  const numeric = th.dataset.sort === 'num';
  const body = table.tBodies[0];
  const key = (row: HTMLTableRowElement) => row.cells[column]?.dataset.v ?? '';
  const sign = dir === 'asc' ? 1 : -1;
  const rows = [...body.rows].map((row, index) => ({ row, index, v: key(row) }));
  rows.sort((a, b) => {
    if (a.v === '' || b.v === '') return a.v === b.v ? a.index - b.index : a.v === '' ? 1 : -1;
    const order = numeric ? Number(a.v) - Number(b.v) : a.v.localeCompare(b.v, 'en', { numeric: true });
    return order * sign || a.index - b.index;
  });
  table.dispatchEvent(new CustomEvent('onhold:sorting', { bubbles: true }));
  body.append(...rows.map((r) => r.row));

  for (const cell of head.cells) {
    if (!cell.dataset.sort) continue;
    cell.setAttribute('aria-sort', cell === th ? (dir === 'asc' ? 'ascending' : 'descending') : 'none');
  }
  table.dataset.sortedBy = `${column}:${dir}`;
  const select = table.id ? document.querySelector<HTMLSelectElement>(`select[data-sort-for="${table.id}"]`) : null;
  if (select && [...select.options].some((o) => o.value === `${column}:${dir}`)) {
    select.value = `${column}:${dir}`;
    select.dispatchEvent(new Event('onhold:sync'));
  }
  table.dispatchEvent(new CustomEvent('onhold:sorted', { bubbles: true }));
}

for (const table of document.querySelectorAll<HTMLTableElement>('table[data-sortable]')) {
  const head = table.tHead!.rows[table.tHead!.rows.length - 1];
  [...head.cells].forEach((th, column) => {
    if (!th.dataset.sort) return;
    if (!th.hasAttribute('aria-sort')) th.setAttribute('aria-sort', 'none');
    th.querySelector('button')?.addEventListener('click', () => {
      const sorted = th.getAttribute('aria-sort');
      const first = (th.dataset.dir as Dir | undefined) ?? 'asc';
      const dir: Dir = sorted === 'none' ? first : sorted === 'ascending' ? 'desc' : 'asc';
      sortTable(table, column, dir);
    });
  });
}

for (const select of document.querySelectorAll<HTMLSelectElement>('select[data-sort-for]')) {
  select.addEventListener('change', () => {
    const table = document.getElementById(select.dataset.sortFor!) as HTMLTableElement | null;
    const [column, dir] = select.value.split(':');
    if (table) sortTable(table, Number(column), dir as Dir);
  });
}
