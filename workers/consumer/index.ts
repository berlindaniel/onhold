/**
 * Takes reports off the queue in batches and stores them, and deletes reports by their delete code.
 * A message is redelivered until it is stored; storing one twice does nothing.
 *
 * Secret: QUEUE_KEY (as on the intake Worker).
 */
import postgres from 'postgres';
import { open, type DeleteMessage, type Message } from '../../shared/message.ts';

interface Env {
  HYPERDRIVE: Hyperdrive;
  QUEUE_KEY: string;
}

export default {
  async queue(batch, env, ctx): Promise<void> {
    const sql = postgres(env.HYPERDRIVE.connectionString, { max: 1, fetch_types: false });
    try {
      const items: Record<string, unknown>[] = [];
      const deletions: { message: (typeof batch.messages)[number]; code: DeleteMessage['delete'] }[] = [];
      for (const message of batch.messages) {
        if ('delete' in message.body) {
          deletions.push({ message, code: message.body.delete });
          continue;
        }
        const { sealed, ...rest } = message.body;
        try {
          items.push({ ...rest, address: await open(sealed, env.QUEUE_KEY, rest.id) });
        } catch {
          // Sealed with another key, or damaged. It goes to the dead-letter queue after its retries.
          message.retry();
        }
      }
      if (items.length) await sql`select public.ingest_batch(${sql.json(items as never)})`;
      if (deletions.length) {
        const [{ gone }] = await sql<{ gone: string[] }[]>`select to_json(public.delete_by_code(${sql.json(deletions.map((d) => d.code))})) as gone`;
        // The queue keeps no order, so the report may still be on its way. Two more looks, then the code is wrong.
        for (const { message, code } of deletions) if (!gone.includes(code.hash) && message.attempts < 3) message.retry({ delaySeconds: 60 });
      }
      // A message already marked for retry stays marked: ackAll does not undo it.
      batch.ackAll();
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Batch not stored');
      batch.retryAll({ delaySeconds: 30 });
    } finally {
      ctx.waitUntil(sql.end());
    }
  },
} satisfies ExportedHandler<Env, Message | DeleteMessage>;
