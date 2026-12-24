/**
 * Takes reports off the queue in batches and stores them.
 * A message is redelivered until it is stored; storing one twice does nothing.
 *
 * Secret: QUEUE_KEY (as on the intake Worker).
 */
import postgres from 'postgres';
import { open, type Message } from '../../shared/message.ts';

interface Env {
  HYPERDRIVE: Hyperdrive;
  QUEUE_KEY: string;
}

export default {
  async queue(batch, env, ctx): Promise<void> {
    const sql = postgres(env.HYPERDRIVE.connectionString, { max: 1, fetch_types: false });
    try {
      const items: Record<string, unknown>[] = [];
      for (const message of batch.messages) {
        const { sealed, ...rest } = message.body;
        try {
          items.push({ ...rest, address: await open(sealed, env.QUEUE_KEY, rest.id) });
        } catch {
          // Sealed with another key, or damaged. It goes to the dead-letter queue after its retries.
          message.retry();
        }
      }
      if (items.length) await sql`select public.ingest_batch(${sql.json(items as never)})`;
      // A message already marked for retry stays marked: ackAll does not undo it.
      batch.ackAll();
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Batch not stored');
      batch.retryAll({ delaySeconds: 30 });
    } finally {
      ctx.waitUntil(sql.end());
    }
  },
} satisfies ExportedHandler<Env, Message>;
