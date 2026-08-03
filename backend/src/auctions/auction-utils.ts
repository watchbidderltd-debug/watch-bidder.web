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

// Owner identity for a listing detail view. Only dealer-to-dealer listings
// (audience 'dealers') expose it: on a seller-owned ('public') auction the owner
// is a seller and bidding stays blind, so their name must never reach a bidding
// dealer. The join in findOneForDealer already gates on audience so the name
// never leaves Postgres; this second gate is the statement of the rule and the
// only part a unit test can reach — the same belt-and-braces split as
// getPublicDealerProfile's SQL filter plus canViewDealerProfile.
export function ownerIdentity(row: {
  audience: string;
  ownerName: string | null;
  ownerBusinessName: string | null;
  ownerApprovedStatus: string | null;
  ownerLocation: string | null;
}): {
  dealerName: string | null;
  dealerLocation: string | null;
  dealerVerified: boolean;
} {
  if (row.audience !== 'dealers') {
    return { dealerName: null, dealerLocation: null, dealerVerified: false };
  }
  return {
    dealerName: row.ownerBusinessName || row.ownerName,
    dealerLocation: row.ownerLocation ?? null,
    // The join that supplies this already filters status = 'approved', so a
    // non-null value means an approved application was found. Read from the
    // status rather than from ownerBusinessName: the fallback case below proves
    // an approved dealer can have no business name, and inferring from it would
    // strip the badge from a dealer who is genuinely verified.
    dealerVerified: row.ownerApprovedStatus !== null,
  };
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
