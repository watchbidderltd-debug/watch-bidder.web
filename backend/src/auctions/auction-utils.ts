import type { DrizzleDB } from '../database/database.module';
import { transactionEventsTable } from '../database/schema';

export async function emitTransactionEvent(
  db: DrizzleDB,
  transactionId: string,
  actor: string,
  event: string,
  description: string,
  visibleTo?: string,
): Promise<void> {
  await db.insert(transactionEventsTable).values({
    transactionId,
    actor,
    event,
    description,
    ...(visibleTo !== undefined ? { visibleTo } : {}),
  });
}

export function calcNet(gross: number, rate: number): number {
  return gross - Math.round(gross * rate);
}
