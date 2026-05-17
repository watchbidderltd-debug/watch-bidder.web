import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { NotificationsService } from '../notifications/notifications.service';

type SuspensionRow = {
  id: string;
  user_id: string;
  role: string;
};

type AuctionRow = { id: string; brand: string; model: string };
type BidRow = { id: string; auction_id: string };
type TxRow = {
  id: string;
  seller_id: string;
  dealer_id: string;
  audience: string;
};

@Injectable()
export class SuspensionSweepService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private notifications: NotificationsService,
  ) {}

  // Cancel frozen items for suspensions whose grace window has elapsed.
  // Idempotent: `outcome IS NULL` filter skips already-processed records,
  // and `status = 'frozen'` filters skip items already cancelled.
  @Cron(CronExpression.EVERY_MINUTE)
  async sweepExpiredSuspensions(): Promise<void> {
    console.log('[SuspensionSweep] tick');
    const expired = await this.db.execute(
      sql`SELECT us.id, us.user_id, u.role
          FROM user_suspensions us
          JOIN "user" u ON u.id = us.user_id
          WHERE us.outcome IS NULL
            AND us.suspension_deadline_at < now()
            AND u.suspended_at IS NOT NULL`,
    );

    console.log(
      `[SuspensionSweep] found ${expired.rows.length} expired suspension(s)`,
    );

    for (const row of expired.rows) {
      const susp = row as SuspensionRow;
      try {
        await this.expireSuspension(susp);
      } catch (err) {
        console.error(
          '[SuspensionSweep] Failed to expire suspension',
          susp.id,
          err,
        );
      }
    }
  }

  private async expireSuspension(susp: SuspensionRow): Promise<void> {
    console.log(
      `[SuspensionSweep] expiring suspension ${susp.id} for user ${susp.user_id} (${susp.role})`,
    );
    const isDealer = susp.role === 'dealer_suspended';

    await this.cancelFrozenAuctions(susp.user_id);
    if (isDealer) {
      await this.cancelFrozenBids(susp.user_id);
    }
    await this.cancelFrozenTransactions(susp.user_id);

    await this.db.execute(
      sql`UPDATE user_suspensions
          SET outcome = 'expired'
          WHERE id = ${susp.id} AND outcome IS NULL`,
    );

    console.log(
      `[SuspensionSweep] done — suspension ${susp.id} marked expired`,
    );
  }

  private async cancelFrozenAuctions(userId: string): Promise<void> {
    const cancelled = await this.db.execute(
      sql`UPDATE auctions
          SET status = 'cancelled',
              cancellation_reason = 'auction_owner_suspended',
              updated_at = now()
          WHERE seller_id = ${userId} AND status = 'frozen'
          RETURNING id, brand, model`,
    );

    for (const row of cancelled.rows) {
      const auction = row as AuctionRow;

      await this.db.execute(
        sql`INSERT INTO auction_events (auction_id, event, actor, description)
            VALUES (${auction.id}, 'cancelled', 'system',
                    'Auction cancelled — seller suspension deadline elapsed.')`,
      );

      // Cascade-cancel any active bids on this auction so they don't dangle
      const cancelledBids = await this.db.execute(
        sql`UPDATE bids
            SET status = 'cancelled',
                cancellation_reason = 'auction_owner_suspended'
            WHERE auction_id = ${auction.id}
              AND status IN ('active', 'accepted')
            RETURNING dealer_id`,
      );

      const bidderIds = new Set<string>();
      for (const b of cancelledBids.rows) {
        bidderIds.add((b as { dealer_id: string }).dealer_id);
      }

      for (const bidderId of bidderIds) {
        await this.notifications.createAndEmit(
          bidderId,
          'activity_cancelled',
          `${auction.brand} ${auction.model} auction cancelled — the seller account remains suspended. You can re-bid on similar listings.`,
          { auctionId: auction.id },
        );
      }
    }
  }

  private async cancelFrozenBids(userId: string): Promise<void> {
    const cancelled = await this.db.execute(
      sql`UPDATE bids
          SET status = 'cancelled',
              cancellation_reason = 'bidder_suspended'
          WHERE dealer_id = ${userId} AND status = 'frozen'
          RETURNING id, auction_id`,
    );

    for (const row of cancelled.rows) {
      const bid = row as BidRow;
      const aucRows = await this.db.execute(
        sql`SELECT seller_id, brand, model, id, audience FROM auctions
            WHERE id = ${bid.auction_id} LIMIT 1`,
      );
      if (aucRows.rows.length === 0) continue;
      const auc = aucRows.rows[0] as {
        seller_id: string;
        brand: string;
        model: string;
        id: string;
        audience: string;
      };
      const link =
        auc.audience === 'dealers'
          ? `/dealer/auctions/${auc.id}`
          : `/seller/listings/${auc.id}`;
      await this.notifications.createAndEmit(
        auc.seller_id,
        'activity_cancelled',
        `A bid on your ${auc.brand} ${auc.model} was cancelled — the bidder account remains suspended.`,
        {
          auctionId: auc.id,
          bidId: bid.id,
          link,
        },
      );
    }
  }

  private async cancelFrozenTransactions(userId: string): Promise<void> {
    // Join auctions to capture audience — drives link role for the counter-party
    const cancelled = await this.db.execute(
      sql`UPDATE transactions t
          SET status = 'cancelled',
              cancellation_reason = 'counterparty_suspended',
              updated_at = now()
          FROM auctions a
          WHERE t.auction_id = a.id
            AND (t.seller_id = ${userId} OR t.dealer_id = ${userId})
            AND t.status = 'frozen'
          RETURNING t.id, t.seller_id, t.dealer_id, a.audience`,
    );

    for (const row of cancelled.rows) {
      const tx = row as TxRow;

      await this.db.execute(
        sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
            VALUES (${tx.id}, 'cancelled', 'system',
                    'Transaction cancelled — counterparty suspension deadline elapsed.')`,
      );

      const infoRows = await this.db.execute(
        sql`SELECT a.brand, a.model
            FROM transactions t
            JOIN auctions a ON t.auction_id = a.id
            WHERE t.id = ${tx.id}
            LIMIT 1`,
      );
      const info = infoRows.rows[0] as
        | { brand: string; model: string }
        | undefined;
      if (!info) continue;

      const counterPartyId =
        tx.seller_id === userId ? tx.dealer_id : tx.seller_id;
      const link = txLinkFor(tx, counterPartyId);

      await this.notifications.createAndEmit(
        counterPartyId,
        'activity_cancelled',
        `${info.brand} ${info.model} transaction cancelled — the counterparty account remains suspended. You can repost or re-bid as appropriate.`,
        { transactionId: tx.id, link },
      );
    }
  }
}

// D2D transactions: both parties are dealers regardless of seller_id/dealer_id columns.
// Public auctions: seller_id is a seller, dealer_id is a dealer.
function txLinkFor(
  tx: { id: string; seller_id: string; audience: string },
  recipientId: string,
): string {
  if (tx.audience === 'dealers') return `/dealer/transactions/${tx.id}`;
  return recipientId === tx.seller_id
    ? `/seller/transactions/${tx.id}`
    : `/dealer/transactions/${tx.id}`;
}
