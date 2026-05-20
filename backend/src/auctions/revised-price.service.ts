import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { auctionsTable, transactionsTable } from '../database/schema';
import { calcNet, emitTransactionEvent } from './auction-utils';

@Injectable()
export class RevisedPriceService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
    private settings: PlatformSettingsService,
  ) {}

  async proposeRevisedPrice(
    transactionId: string,
    userId: string,
    payload: { amount: number; reason: string },
    files: Express.Multer.File[],
  ) {
    const [tx] = await this.db
      .select({
        status: transactionsTable.status,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        disputeRaisedAt: transactionsTable.disputeRaisedAt,
        frozenFromStatus: transactionsTable.frozenFromStatus,
        revisedPriceProposal: transactionsTable.revisedPriceProposal,
        audience: auctionsTable.audience,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.dealerId !== userId) {
      throw new BadRequestException(
        'Only the dealer can propose a revised price',
      );
    }
    if (tx.status !== 'verification') {
      throw new BadRequestException(
        'Revised price proposal only available during verification',
      );
    }
    if (tx.disputeRaisedAt) {
      throw new BadRequestException('Transaction is under dispute');
    }
    if (tx.revisedPriceProposal) {
      throw new BadRequestException('A proposal is already outstanding');
    }

    let photoUrls: string[] = [];
    if (files.length > 0) {
      photoUrls = await Promise.all(
        files.map((f) => this.s3.upload(f, 'revised-price')),
      );
    }

    const proposal = {
      amount: payload.amount,
      reason: payload.reason.trim(),
      photoUrls,
      proposedAt: new Date().toISOString(),
      status: 'pending' as const,
    };

    const now = new Date();
    const [updated] = await this.db
      .update(transactionsTable)
      .set({
        revisedPriceProposal: proposal,
        updatedAt: now,
        // dispute not active → not yet paused → start pause window
        ...(tx.disputeRaisedAt ? {} : { verificationTimerPausedAt: now }),
      })
      .where(eq(transactionsTable.id, transactionId))
      .returning();

    const dealerFeeRate = await this.settings.getNumber(
      'dealer_fee_rate',
      0.02,
    );
    await emitTransactionEvent(
      this.db,
      transactionId,
      'dealer',
      'revised_price_proposed',
      `Dealer proposed revised price: £${tx.audience === 'dealers' ? payload.amount : calcNet(payload.amount, dealerFeeRate)} — ${payload.reason.trim()}`,
    );

    return updated;
  }

  async withdrawRevisedPrice(transactionId: string, userId: string) {
    const [tx] = await this.db
      .select({
        dealerId: transactionsTable.dealerId,

        revisedPriceProposal: transactionsTable.revisedPriceProposal,
        disputeRaisedAt: transactionsTable.disputeRaisedAt,
        frozenFromStatus: transactionsTable.frozenFromStatus,

        verificationTimerPausedAt: transactionsTable.verificationTimerPausedAt,

        verificationTimerPausedMs: transactionsTable.verificationTimerPausedMs,
      })
      .from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.dealerId !== userId) {
      throw new BadRequestException(
        'Only the dealer can withdraw a revised price proposal',
      );
    }
    if (!tx.revisedPriceProposal) {
      throw new BadRequestException('No outstanding proposal to withdraw');
    }

    const now = new Date();
    const disputeStillActive = !!tx.disputeRaisedAt;
    const pausedAt = tx.verificationTimerPausedAt
      ? new Date(String(tx.verificationTimerPausedAt))
      : null;
    const accumulatedMs =
      !disputeStillActive && pausedAt
        ? (Number(tx.verificationTimerPausedMs) || 0) +
          (now.getTime() - pausedAt.getTime())
        : Number(tx.verificationTimerPausedMs) || 0;

    const [updated] = await this.db
      .update(transactionsTable)
      .set({
        revisedPriceProposal: null,
        updatedAt: now,
        verificationTimerPausedMs: accumulatedMs,
        ...(disputeStillActive ? {} : { verificationTimerPausedAt: null }),
      })
      .where(eq(transactionsTable.id, transactionId))
      .returning();

    await emitTransactionEvent(
      this.db,
      transactionId,
      'dealer',
      'revised_price_withdrawn',
      'Dealer withdrew revised price proposal',
    );

    return updated;
  }

  async acceptRevisedPrice(transactionId: string, userId: string) {
    const [tx] = await this.db
      .select({
        sellerId: transactionsTable.sellerId,
        status: transactionsTable.status,

        revisedPriceProposal: transactionsTable.revisedPriceProposal,

        verificationTimerPausedAt: transactionsTable.verificationTimerPausedAt,

        verificationTimerPausedMs: transactionsTable.verificationTimerPausedMs,
        audience: auctionsTable.audience,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.sellerId !== userId) {
      throw new BadRequestException(
        'Only the seller can accept a revised price proposal',
      );
    }
    if (tx.status !== 'verification') {
      throw new BadRequestException(
        'Revised price can only be accepted during verification',
      );
    }
    if (!tx.revisedPriceProposal) {
      throw new BadRequestException('No outstanding revised price proposal');
    }

    const now = new Date();
    const pausedAt = tx.verificationTimerPausedAt
      ? new Date(String(tx.verificationTimerPausedAt))
      : null;
    const accumulatedMs = pausedAt
      ? (Number(tx.verificationTimerPausedMs) || 0) +
        (now.getTime() - pausedAt.getTime())
      : Number(tx.verificationTimerPausedMs) || 0;

    const revisedAmount = (tx.revisedPriceProposal as { amount: number })
      .amount;

    const [updated] = await this.db
      .update(transactionsTable)
      .set({
        amount: revisedAmount,
        verifiedAt: now,
        status: 'payment',
        revisedPriceProposal: null,
        verificationTimerPausedMs: accumulatedMs,
        verificationTimerPausedAt: null,
        updatedAt: now,
      })
      .where(eq(transactionsTable.id, transactionId))
      .returning();

    const dealerFeeRate = await this.settings.getNumber(
      'dealer_fee_rate',
      0.02,
    );
    await emitTransactionEvent(
      this.db,
      transactionId,
      'seller',
      'revised_price_accepted',
      `Seller accepted revised price: £${tx.audience === 'dealers' ? revisedAmount : calcNet(revisedAmount, dealerFeeRate)}`,
    );

    return updated;
  }

  async rejectRevisedPrice(transactionId: string, userId: string) {
    const [tx] = await this.db
      .select({
        sellerId: transactionsTable.sellerId,
        status: transactionsTable.status,

        revisedPriceProposal: transactionsTable.revisedPriceProposal,

        verificationTimerPausedAt: transactionsTable.verificationTimerPausedAt,

        verificationTimerPausedMs: transactionsTable.verificationTimerPausedMs,
      })
      .from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.sellerId !== userId) {
      throw new BadRequestException(
        'Only the seller can reject a revised price proposal',
      );
    }
    if (tx.status !== 'verification') {
      throw new BadRequestException(
        'Revised price can only be rejected during verification',
      );
    }
    if (!tx.revisedPriceProposal) {
      throw new BadRequestException('No outstanding revised price proposal');
    }

    const now = new Date();
    const pausedAt = tx.verificationTimerPausedAt
      ? new Date(String(tx.verificationTimerPausedAt))
      : null;
    const accumulatedMs = pausedAt
      ? (Number(tx.verificationTimerPausedMs) || 0) +
        (now.getTime() - pausedAt.getTime())
      : Number(tx.verificationTimerPausedMs) || 0;

    const [updated] = await this.db
      .update(transactionsTable)
      .set({
        revisedPriceProposal: null,
        verificationTimerPausedMs: accumulatedMs,
        verificationTimerPausedAt: null,
        updatedAt: now,
      })
      .where(eq(transactionsTable.id, transactionId))
      .returning();

    await emitTransactionEvent(
      this.db,
      transactionId,
      'seller',
      'revised_price_rejected',
      'Seller rejected revised price proposal',
    );

    return updated;
  }
}
