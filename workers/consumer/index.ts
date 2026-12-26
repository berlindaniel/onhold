/**
 * Takes reports off the queue in batches and stores them, deletes reports by their delete code, counts votes in the AI
 * debate, and keeps the companies people ask for.
 * A message is redelivered until it is stored; storing one twice does nothing. What fails for ten minutes moves to a second
 * queue, which this Worker also reads, every three hours for twelve days (wrangler.jsonc sets both delays).
 *
 * Secret: QUEUE_KEY (as on the intake Worker).
 */
import postgres from 'postgres';
import { open, type DeleteMessage, type Message, type RequestMessage, type VoteMessage } from '../../shared/message.ts';

interface Env {
  HYPERDRIVE: Hyperdrive;
  QUEUE_KEY: string;
}

interface Extra { message: { retry(): void }; item: Record<string, unknown> }
/** Stores what came along with the reports. If that fails, only these messages come back. */
async function apart(extras: Extra[], store: (rows: Extra['item'][]) => PromiseLike<unknown>) {
  try {
    await store(extras.map(({ item }) => item));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Not stored');
    for (const { message } of extras) message.retry();
  }
}

export default {
  async queue(batch, env, ctx): Promise<void> {
    const sql = postgres(env.HYPERDRIVE.connectionString, { max: 1, fetch_types: false });
    try {
      const items: Record<string, unknown>[] = [];
      const deletions: { message: (typeof batch.messages)[number]; code: DeleteMessage['delete'] }[] = [];
      const votes: Extra[] = [];
      const requests: Extra[] = [];
      for (const message of batch.messages) {
        if ('delete' in message.body) {
          deletions.push({ message, code: message.body.delete });
          continue;
        }
        if ('request' in message.body) {
          requests.push({ message, item: message.body.request });
          continue;
        }
        const { sealed, ...rest } = 'vote' in message.body ? message.body.vote : message.body;
        try {
          const item = { ...rest, address: await open(sealed, env.QUEUE_KEY, rest.id) };
          if ('vote' in message.body) votes.push({ message, item });
          else items.push(item);
        } catch {
          // Sealed with another key, or damaged. It goes to the dead-letter queue after its retries.
          message.retry();
        }
      }
      if (items.length) await sql`select public.ingest_batch(${sql.json(items as never)})`;
      if (deletions.length) {
        const [{ gone }] = await sql<{ gone: string[] }[]>`select to_json(public.delete_by_code(${sql.json(deletions.map((d) => d.code))})) as gone`;
        // The queue keeps no order, and after an outage a report can come in hours late, so a code is looked up again until it expires.
        for (const { message, code } of deletions) if (!gone.includes(code.hash)) message.retry();
      }
      // Neither of these holds up the reports that came with them.
      if (votes.length) await apart(votes, (rows) => sql`select public.ingest_votes(${sql.json(rows as never)})`);
      if (requests.length) await apart(requests, (rows) => sql`select public.ingest_company_requests(${sql.json(rows as never)})`);
      // A message already marked for retry stays marked: ackAll does not undo it.
      batch.ackAll();
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Batch not stored');
      batch.retryAll();
    } finally {
      ctx.waitUntil(sql.end());
    }
  },
} satisfies ExportedHandler<Env, Message | DeleteMessage | VoteMessage | RequestMessage>;
