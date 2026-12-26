/**
 * The companies people asked for on /request/, the most wanted first.
 *
 *   node pipeline/company-requests.ts                                 new ones
 *   node pipeline/company-requests.ts --all                           every one, with where it stands
 *   node pipeline/company-requests.ts planned|added|declined|new "<name>" ["<name>"...]
 *   add --dry-run to see the change without making it
 */
import { DB_URL, db } from './lib/db.ts';

interface Wanted { name: string; site: string | null; requests: number; first_on: string; last_on: string; status: string }
const STATES = ['new', 'planned', 'added', 'declined'];

const argv = process.argv.slice(2);
const [state, ...names] = argv.filter((word) => !word.startsWith('--'));
const rpc = <T>(name: string, body: unknown) => db<T>(`rpc/${name}`, { method: 'POST', body, secret: true });

if (!state) {
  const wanted = await rpc<Wanted[]>('company_requests', { state: argv.includes('--all') ? null : 'new' });
  for (const { name, site, requests, first_on, last_on, status } of wanted) {
    console.log(`${String(requests).padStart(5)}  ${name.padEnd(32)} ${status.padEnd(9)} ${first_on} to ${last_on}  ${site ?? ''}`);
  }
  console.log(`${wanted.length} ${wanted.length === 1 ? 'company' : 'companies'} at ${DB_URL}`);
} else {
  if (!STATES.includes(state) || !names.length) throw new Error(`Say where it stands (${STATES.join(', ')}), then the names in quotes`);
  if (argv.includes('--dry-run')) console.log(`Would mark as ${state}: ${names.join(', ')}`);
  else console.log(`Marked as ${state}: ${(await rpc<string[]>('mark_company_requests', { names, state })).join(', ') || 'nothing, no such name'}`);
}
