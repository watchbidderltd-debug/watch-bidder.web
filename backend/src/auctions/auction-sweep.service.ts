import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { NotificationsService } from '../notifications/notifications.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { emitTransactionEvent } from './auction-utils';
import { auctionOwnerLink, txLink } from './notification-helpers';

type AuctionRow = {
  id: string;
  seller_id: string;
  brand: string;
  model: string;
  audience: string;
};

type AutoAcceptRow = {
  id: string;
  seller_id: string;
  dealer_id: string;
  audience: string;
};

@Injectable()
export class AuctionSweepService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private notifications: NotificationsService,
    private settings: PlatformSettingsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async sweep(): Promise<void> {
    await this.notifyEndingSoon();
    await this.endExpiredAuctions();
    await this.autoAcceptVerification();
  }

  // Warn the owner once when an auction enters its final 20% of run time. The
  // threshold is proportional so it stays meaningful across the short windows
  // (15m → ~3m left, 1h → ~12m, 6h → ~72m). dedupeKey makes it fire exactly
  // once even though the row keeps matching every minute.
  private async notifyEndingSoon(): Promise<void> {
    const rows = await this.db.execute(
      sql`SELECT a.id, a.seller_id, a.brand, a.model, a.audience
          FROM auctions a
          WHERE a.status = 'active'
            AND a.ends_at > now()
            AND a.ends_at - now() < (a.ends_at - a.created_at) * 0.2
            AND NOT EXISTS (
              SELECT 1 FROM notifications n
              WHERE n.dedupe_key = 'auction_ending_soon:' || a.id
            )`,
    );

    for (const row of rows.rows as AuctionRow[]) {
      await this.safeNotify(
        row.seller_id,
        'auction_ending_soon',
        `Your auction for ${row.brand} ${row.model} is ending soon.`,
        {
          auctionId: row.id,
          link: auctionOwnerLink({ id: row.id, audience: row.audience }),
        },
        `auction_ending_soon:${row.id}`,
      );
    }
  }

  // Transition expired auctions to 'ended' (accepted ones are already 'sold'),
  // then notify the owner. Notification is keyed off the committed 'ended'
  // state via an anti-join, so it fires once regardless of whether this sweep
  // or a lazy read flipped the status, and is safe across two backends.
  private async endExpiredAuctions(): Promise<void> {
    await this.db.execute(
      sql`UPDATE auctions
          SET status = 'ended', updated_at = now()
          WHERE status = 'active' AND ends_at < now()`,
    );

    const rows = await this.db.execute(
      sql`SELECT a.id, a.seller_id, a.brand, a.model, a.audience
          FROM auctions a
          WHERE a.status = 'ended'
            AND NOT EXISTS (
              SELECT 1 FROM notifications n
              WHERE n.dedupe_key = 'auction_ended:' || a.id
            )`,
    );

    for (const row of rows.rows as AuctionRow[]) {
      await this.safeNotify(
        row.seller_id,
        'auction_ended',
        `Your auction for ${row.brand} ${row.model} ended.`,
        {
          auctionId: row.id,
          link: auctionOwnerLink({ id: row.id, audience: row.audience }),
        },
        `auction_ended:${row.id}`,
      );
    }
  }

  // Auto-accept verification once the window (default 48h) has elapsed with no
  // dispute or outstanding revised-price proposal. The UPDATE ... RETURNING
  // with `auto_accepted_at IS NULL` is the atomic claim — only one backend
  // flips each transaction, so the timeline event and both notifications fire
  // exactly once.
  private async autoAcceptVerification(): Promise<void> {
    const hours = await this.settings.getNumber(
      'verification_auto_accept_hours',
      48,
    );

    const accepted = await this.db.execute(
      sql`UPDATE transactions t
          SET status = 'payment',
              verified_at = now(),
              auto_accepted_at = now(),
              updated_at = now()
          FROM auctions a
          WHERE t.auction_id = a.id
            AND t.status = 'verification'
            AND t.delivered_at IS NOT NULL
            AND t.dispute_raised_at IS NULL
            AND t.revised_price_proposal IS NULL
            AND t.verified_at IS NULL
            AND t.auto_accepted_at IS NULL
            AND t.delivered_at
                + (t.verification_timer_paused_ms
                   + COALESCE(
                       EXTRACT(EPOCH FROM (now() - t.verification_timer_paused_at)) * 1000,
                       0
                     )) * interval '1 millisecond'
                + (${hours} * interval '1 hour') < now()
          RETURNING t.id, t.seller_id, t.dealer_id, a.audience`,
    );

    for (const row of accepted.rows as AutoAcceptRow[]) {
      try {
        await emitTransactionEvent(
          this.db,
          row.id,
          'system',
          'auto_accepted',
          `Verification auto-accepted after ${hours}h — proceeding to payment`,
        );
      } catch (err) {
        console.error(
          '[AuctionSweep] auto_accepted event failed:',
          row.id,
          err,
        );
      }

      const message =
        `The ${hours}-hour verification window elapsed — ` +
        'the transaction auto-completed.';
      for (const recipientId of [row.seller_id, row.dealer_id]) {
        const role = recipientId === row.seller_id ? 'seller' : 'dealer';
        await this.safeNotify(
          recipientId,
          'verification_auto_accepted',
          message,
          {
            transactionId: row.id,
            link: txLink(
              { id: row.id, sellerId: row.seller_id, audience: row.audience },
              recipientId,
            ),
          },
          `verification_auto_accepted:${row.id}:${role}`,
        );
      }
    }
  }

  private async safeNotify(
    userId: string,
    type: string,
    message: string,
    metadata: Record<string, unknown>,
    dedupeKey: string,
  ): Promise<void> {
    try {
      await this.notifications.createAndEmit(
        userId,
        type,
        message,
        metadata,
        dedupeKey,
      );
    } catch (err) {
      console.error('[AuctionSweep] notify failed:', type, dedupeKey, err);
    }
  }
}
