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

// Parse an auction duration token to milliseconds. Tokens are either a preset
// ("15m" | "30m" | "1h" | "6h") or a custom whole-hours value ("{N}h").
export function durationToMs(duration: string): number {
  const match = /^(\d+)(m|h)$/.exec(duration);
  if (!match) {
    throw new Error(`Invalid auction duration: ${duration}`);
  }
  const value = Number(match[1]);
  return match[2] === 'h' ? value * 60 * 60 * 1000 : value * 60 * 1000;
}
