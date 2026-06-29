import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  auctionsTable,
  transactionsTable,
  transactionTrackingEventsTable,
} from '../database/schema';
import { emitTransactionEvent } from '../auctions/auction-utils';
import { txLink } from '../auctions/notification-helpers';
import { NotificationsService } from '../notifications/notifications.service';
import {
  TRACKING_PROVIDER,
  type RegisterTrackerResult,
  type TrackingProvider,
} from './tracking.types';

@Injectable()
export class TrackingService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    @Inject(TRACKING_PROVIDER) private provider: TrackingProvider,
    private notifications: NotificationsService,
  ) {}

  // Thin pass-through used by the transaction flow when the seller submits
  // tracking. Throws on failure — the caller wraps it so registration never
  // blocks the transaction (manual flow stays available).
  registerTracker(
    carrier: string,
    trackingNumber: string,
  ): Promise<RegisterTrackerResult> {
    return this.provider.registerTracker(carrier, trackingNumber);
  }

  async handleWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<void> {
    const { trackerId, current, events } = this.provider.verifyAndParseWebhook(
      rawBody,
      headers,
    );

    const [tx] = await this.db
      .select({
        id: transactionsTable.id,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        audience: auctionsTable.audience,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .where(eq(transactionsTable.trackingProviderId, trackerId))
      .limit(1);

    // Unknown tracker (e.g. test event or a deleted transaction) — ack and drop.
    if (!tx) return;

    // Append milestones. The (transaction_id, status, occurred_at) unique key
    // makes webhook retries idempotent no-ops.
    if (events.length > 0) {
      await this.db
        .insert(transactionTrackingEventsTable)
        .values(
          events.map((e) => ({
            transactionId: tx.id,
            status: e.status,
            description: e.description,
            occurredAt: e.occurredAt,
          })),
        )
        .onConflictDoNothing();
    }

    if (current) {
      await this.db
        .update(transactionsTable)
        .set({ trackingStatus: current, updatedAt: new Date() })
        .where(eq(transactionsTable.id, tx.id));
    }

    if (current === 'delivered') {
      await this.autoAdvanceDelivered(tx);
    } else if (current === 'exception') {
      await this.notifyException(tx);
    }
  }

  // Dev-only shortcut: force a transaction to "delivered" so the flow can be
  // demoed past shipping without a real carrier scan. Reuses the exact webhook
  // auto-advance path (delivery -> verification, starts the 48h timer). Gated to
  // development in the controller.
  async devMarkDelivered(transactionId: string): Promise<void> {
    const [tx] = await this.db
      .select({
        id: transactionsTable.id,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        audience: auctionsTable.audience,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) throw new NotFoundException('Transaction not found');

    await this.db
      .update(transactionsTable)
      .set({ trackingStatus: 'delivered', updatedAt: new Date() })
      .where(eq(transactionsTable.id, tx.id));

    await this.autoAdvanceDelivered(tx);
  }

  // Atomic claim: flips delivery -> verification and stamps delivered_at only
  // if neither the webhook nor the manual confirm has done so yet. The 48h
  // verification sweep keys off delivered_at, so this starts the timer without
  // touching funds/price. Whichever signal arrives first wins; the other is a
  // guarded no-op (0 rows).
  private async autoAdvanceDelivered(tx: {
    id: string;
    sellerId: string;
    dealerId: string;
    audience: string;
  }): Promise<void> {
    const claimed = await this.db.execute(
      sql`UPDATE transactions
          SET delivered_at = now(),
              status = 'verification',
              updated_at = now()
          WHERE id = ${tx.id}
            AND status = 'delivery'
            AND delivered_at IS NULL
          RETURNING id`,
    );

    if (claimed.rows.length === 0) return;

    await emitTransactionEvent(
      this.db,
      tx.id,
      'system',
      'delivery_confirmed',
      'Carrier reported the parcel as delivered',
    );

    await this.notifications.createAndEmit(
      tx.sellerId,
      'shipment_delivered',
      'Tracking shows your watch was delivered.',
      { transactionId: tx.id, link: this.link(tx, tx.sellerId) },
      `shipment_delivered:${tx.id}`,
    );
    await this.notifications.createAndEmit(
      tx.sellerId,
      'verification_started',
      "The dealer is verifying your watch. You'll be updated within 48 hours.",
      { transactionId: tx.id, link: this.link(tx, tx.sellerId) },
      `verification_started:${tx.id}`,
    );
  }

  private async notifyException(tx: {
    id: string;
    sellerId: string;
    dealerId: string;
    audience: string;
  }): Promise<void> {
    await emitTransactionEvent(
      this.db,
      tx.id,
      'system',
      'tracking_exception',
      'Carrier reported a delivery exception (e.g. return to sender)',
    );

    const message =
      'Tracking reported a delivery problem (e.g. return to sender). Please review.';
    for (const recipientId of [tx.sellerId, tx.dealerId]) {
      await this.notifications.createAndEmit(
        recipientId,
        'tracking_exception',
        message,
        { transactionId: tx.id, link: this.link(tx, recipientId) },
        `tracking_exception:${tx.id}:${recipientId}`,
      );
    }
  }

  private link(
    tx: { id: string; sellerId: string; audience: string },
    recipientId: string,
  ): string {
    return txLink(
      { id: tx.id, sellerId: tx.sellerId, audience: tx.audience },
      recipientId,
    );
  }
}
