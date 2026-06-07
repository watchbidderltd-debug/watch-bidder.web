import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, lte } from 'drizzle-orm';
import { Cron } from '@nestjs/schedule';
import { alias } from 'drizzle-orm/pg-core';
import Stripe from 'stripe';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  auctionsTable,
  feeChargesTable,
  pendingFeesTable,
  transactionEventsTable,
  transactionsTable,
  userTable,
} from '../database/schema';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';

// Retry offsets in days from the original failure — T+1, T+3, T+7
const RETRY_DELAY_DAYS = [1, 3, 7] as const;

@Injectable()
export class FeeService {
  private readonly logger = new Logger(FeeService.name);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private stripe: any;

  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private config: ConfigService,
    private settings: PlatformSettingsService,
  ) {
    this.stripe = new Stripe(this.config.get<string>('STRIPE_SECRET_KEY')!);
  }

  private async getFeeRate(): Promise<number> {
    return this.settings.getNumber('transaction_fee_rate', 0.02);
  }

  async chargeCompletionFees(transactionId: string): Promise<void> {
    const sellerUser = alias(userTable, 'seller_user');
    const dealerUser = alias(userTable, 'dealer_user');

    const [tx] = await this.db
      .select({
        amount: transactionsTable.amount,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        sellerCustomerId: sellerUser.stripeCustomerId,
        sellerPaymentMethodId: sellerUser.stripePaymentMethodId,
        dealerCustomerId: dealerUser.stripeCustomerId,
        audience: auctionsTable.audience,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .innerJoin(sellerUser, eq(transactionsTable.sellerId, sellerUser.id))
      .innerJoin(dealerUser, eq(transactionsTable.dealerId, dealerUser.id))
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return;

    // Dealer-to-dealer transactions: margin was captured at listing time.
    // No completion fees charged to either party.
    if (tx.audience === 'dealers') return;

    const feeRate = await this.getFeeRate();
    // Amount stored in whole GBP — convert to pence for Stripe
    const dealerFeePence = Math.round(tx.amount * 100 * feeRate);
    const sellerNetGbp = tx.amount * (1 - feeRate);
    const sellerFeePence = Math.round(sellerNetGbp * 100 * feeRate);

    await Promise.all([
      this.chargeParty({
        transactionId,
        party: 'seller',
        amount: sellerFeePence,
        customerId: tx.sellerCustomerId,
        paymentMethodId: tx.sellerPaymentMethodId,
        attemptCount: 0,
      }),
      this.chargeParty({
        transactionId,
        party: 'dealer',
        amount: dealerFeePence,
        customerId: tx.dealerCustomerId,
        paymentMethodId: null,
        attemptCount: 0,
      }),
    ]);
  }

  private async chargeParty(opts: {
    transactionId: string;
    party: 'seller' | 'dealer';
    amount: number;
    customerId: string | null;
    paymentMethodId: string | null;
    attemptCount: number;
  }): Promise<void> {
    const { transactionId, party, amount, attemptCount } = opts;
    let { customerId, paymentMethodId } = opts;

    try {
      if (!customerId) throw new Error('No Stripe customer on file');

      if (party === 'dealer') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const customer = (await this.stripe.customers.retrieve(
          customerId,
        )) as any;
        paymentMethodId =
          (customer.invoice_settings?.default_payment_method as
            | string
            | null) ?? null;
        if (!paymentMethodId) {
          throw new Error(
            'No default payment method on dealer Stripe customer',
          );
        }
      }

      if (!paymentMethodId) throw new Error('No payment method on file');

      await this.stripe.paymentIntents.create(
        {
          amount,
          currency: 'gbp',
          customer: customerId,
          payment_method: paymentMethodId,
          off_session: true,
          confirm: true,
          description: `Luvore platform fee — transaction ${transactionId}`,
        },
        { idempotencyKey: `fee-${party}-${transactionId}-${attemptCount}` },
      );

      await this.db.insert(feeChargesTable).values({
        transactionId,
        party,
        amountPence: amount,
      });

      await this.db.insert(transactionEventsTable).values({
        transactionId,
        actor: party,
        event: 'fee_charged',
        description: `Platform fee of £${(amount / 100).toFixed(2)} charged`,
        visibleTo: party,
      });
    } catch (err) {
      const stripeError = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `[FeeService] ${party} fee failed for tx ${transactionId}: ${stripeError}`,
      );

      const now = new Date();
      const nextRetryAt = new Date(now);
      nextRetryAt.setDate(nextRetryAt.getDate() + RETRY_DELAY_DAYS[0]);

      await this.db.insert(pendingFeesTable).values({
        transactionId,
        party,
        amount,
        stripeError,
        status: 'pending',
        attemptCount: 1,
        nextRetryAt,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  @Cron('0 8 * * *')
  async retryPendingFees(): Promise<void> {
    const now = new Date();
    const pending = await this.db
      .select()
      .from(pendingFeesTable)
      .where(
        and(
          eq(pendingFeesTable.status, 'pending'),
          lte(pendingFeesTable.nextRetryAt, now),
        ),
      );

    for (const fee of pending) {
      await this.retryFee(fee);
    }
  }

  private async retryFee(
    fee: typeof pendingFeesTable.$inferSelect,
  ): Promise<void> {
    const { id, transactionId, party, amount, attemptCount } = fee;

    const sellerUser = alias(userTable, 'seller_user');
    const dealerUser = alias(userTable, 'dealer_user');

    const [tx] = await this.db
      .select({
        sellerCustomerId: sellerUser.stripeCustomerId,
        sellerPaymentMethodId: sellerUser.stripePaymentMethodId,
        dealerCustomerId: dealerUser.stripeCustomerId,
      })
      .from(transactionsTable)
      .innerJoin(sellerUser, eq(transactionsTable.sellerId, sellerUser.id))
      .innerJoin(dealerUser, eq(transactionsTable.dealerId, dealerUser.id))
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return;

    const customerId =
      party === 'seller' ? tx.sellerCustomerId : tx.dealerCustomerId;
    let paymentMethodId = party === 'seller' ? tx.sellerPaymentMethodId : null;

    try {
      if (!customerId) throw new Error('No Stripe customer on file');

      if (party === 'dealer') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const customer = (await this.stripe.customers.retrieve(
          customerId,
        )) as any;
        paymentMethodId =
          (customer.invoice_settings?.default_payment_method as
            | string
            | null) ?? null;
        if (!paymentMethodId) {
          throw new Error(
            'No default payment method on dealer Stripe customer',
          );
        }
      }

      if (!paymentMethodId) throw new Error('No payment method on file');

      await this.stripe.paymentIntents.create(
        {
          amount,
          currency: 'gbp',
          customer: customerId,
          payment_method: paymentMethodId,
          off_session: true,
          confirm: true,
          description: `Luvore platform fee retry — transaction ${transactionId}`,
        },
        { idempotencyKey: `fee-${party}-${transactionId}-${attemptCount}` },
      );

      await this.db.delete(pendingFeesTable).where(eq(pendingFeesTable.id, id));

      await this.db.insert(feeChargesTable).values({
        transactionId,
        party,
        amountPence: amount,
      });

      await this.db.insert(transactionEventsTable).values({
        transactionId,
        actor: party,
        event: 'fee_charged',
        description: `Platform fee of £${(amount / 100).toFixed(2)} charged (retry ${attemptCount})`,
        visibleTo: party,
      });
    } catch (err) {
      const stripeError = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `[FeeService] ${party} fee retry #${attemptCount} failed for tx ${transactionId}: ${stripeError}`,
      );

      const newAttemptCount = attemptCount + 1;
      const now = new Date();

      if (newAttemptCount > RETRY_DELAY_DAYS.length) {
        await this.db
          .update(pendingFeesTable)
          .set({
            status: 'failed',
            stripeError,
            attemptCount: newAttemptCount,
            updatedAt: now,
          })
          .where(eq(pendingFeesTable.id, id));
        this.logger.error(
          `[FeeService] ${party} fee terminally failed for tx ${transactionId}`,
        );
        return;
      }

      // Retry delays are relative to original createdAt (T+1, T+3, T+7)
      const origin = fee.createdAt ? new Date(String(fee.createdAt)) : now;
      const nextRetryAt = new Date(origin);
      nextRetryAt.setDate(
        nextRetryAt.getDate() + RETRY_DELAY_DAYS[newAttemptCount - 1],
      );

      await this.db
        .update(pendingFeesTable)
        .set({
          stripeError,
          attemptCount: newAttemptCount,
          nextRetryAt,
          updatedAt: now,
        })
        .where(eq(pendingFeesTable.id, id));
    }
  }
}
