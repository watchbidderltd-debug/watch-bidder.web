import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { FeeService } from '../stripe/fee.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { NotificationsService } from '../notifications/notifications.service';
import { TrackingService } from '../tracking/tracking.service';
import {
  auctionsTable,
  disputesTable,
  transactionsTable,
  transactionEventsTable,
  transactionTrackingEventsTable,
  userTable,
} from '../database/schema';
import { emitTransactionEvent } from './auction-utils';
import {
  validateStatusTransition,
  buildUpdateEmitters,
} from './transaction-update-helpers';

export interface TransactionRow {
  id: string;
  amount: number;
  status: string;
  createdAt: Date;
  auctionId: string;
  brand: string;
  model: string;
  reference: string;
  photos: string[];
  sellerId: string;
  dealerId: string;
}

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
    private fee: FeeService,
    private settings: PlatformSettingsService,
    private notifications: NotificationsService,
    private tracking: TrackingService,
  ) {}

  async getTransaction(transactionId: string, userId: string) {
    const sellerUser = alias(userTable, 'seller_user');
    const dealerUser = alias(userTable, 'dealer_user');

    const rows = await this.db
      .select({
        id: transactionsTable.id,
        amount: transactionsTable.amount,
        status: transactionsTable.status,
        createdAt: transactionsTable.createdAt,
        auctionId: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        photos: auctionsTable.photos,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        sellerName: sellerUser.name,
        dealerName: dealerUser.name,
        fulfilmentMethod: transactionsTable.fulfilmentMethod,
        paymentStatus: transactionsTable.paymentStatus,
        trackingCarrier: transactionsTable.trackingCarrier,
        trackingNumber: transactionsTable.trackingNumber,
        trackingStatus: transactionsTable.trackingStatus,
        trackingError: transactionsTable.trackingError,
        shippedAt: transactionsTable.shippedAt,
        deliveredAt: transactionsTable.deliveredAt,
        meetupProposal: transactionsTable.meetupProposal,
        meetupDetails: transactionsTable.meetupDetails,
        revisedPriceProposal: transactionsTable.revisedPriceProposal,

        verificationTimerPausedAt: transactionsTable.verificationTimerPausedAt,

        verificationTimerPausedMs: transactionsTable.verificationTimerPausedMs,
        verifiedAt: transactionsTable.verifiedAt,
        completedAt: transactionsTable.completedAt,

        autoAcceptedAt: transactionsTable.autoAcceptedAt,

        disputeRaisedAt: transactionsTable.disputeRaisedAt,
        frozenFromStatus: transactionsTable.frozenFromStatus,
        cancellationReason: transactionsTable.cancellationReason,
        fulfilmentShip: auctionsTable.fulfilmentShip,
        fulfilmentMeetup: auctionsTable.fulfilmentMeetup,
        audience: auctionsTable.audience,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .innerJoin(sellerUser, eq(transactionsTable.sellerId, sellerUser.id))
      .innerJoin(dealerUser, eq(transactionsTable.dealerId, dealerUser.id))
      .where(
        and(
          eq(transactionsTable.id, transactionId),
          or(
            eq(transactionsTable.sellerId, userId),
            eq(transactionsTable.dealerId, userId),
          ),
        ),
      )
      .limit(1);

    const row = rows[0] ?? null;

    let disputeFields: {
      disputeReference: string | null;
      disputeFiledBy: 'seller' | 'dealer' | null;
      disputeFiledAt: Date | null;
      disputeReason: string | null;
      disputeOutcome: string | null;
      disputeEvidence: string[];
      disputeDescription: string | null;
    } | null = null;

    const disputeRaisedAtDate = row?.disputeRaisedAt
      ? new Date(String(row.disputeRaisedAt))
      : null;

    if (row?.disputeRaisedAt) {
      const disputeResult = await this.db.execute(
        sql<{
          id: string;
          submitter_id: string;
          issue_category: string;
          preferred_outcome: string;
          evidence_urls: unknown;
          description: string;
          created_at: Date;
        }>`
          select
            id,
            submitter_id,
            issue_category,
            preferred_outcome,
            evidence_urls,
            description,
            created_at
          from disputes
          where transaction_id = ${transactionId}
          order by created_at desc
          limit 1
        `,
      );

      const latestDispute = disputeResult.rows[0];

      if (latestDispute) {
        const submitterId =
          typeof latestDispute.submitter_id === 'string'
            ? latestDispute.submitter_id
            : '';
        const disputeId =
          typeof latestDispute.id === 'string' ? latestDispute.id : '';
        const issueCategory =
          typeof latestDispute.issue_category === 'string'
            ? latestDispute.issue_category
            : null;
        const preferredOutcome =
          typeof latestDispute.preferred_outcome === 'string'
            ? latestDispute.preferred_outcome
            : null;
        const description =
          typeof latestDispute.description === 'string'
            ? latestDispute.description
            : null;
        const createdAt =
          latestDispute.created_at instanceof Date
            ? latestDispute.created_at
            : disputeRaisedAtDate;

        const disputeFiledBy: 'seller' | 'dealer' | null =
          submitterId === row.sellerId
            ? 'seller'
            : submitterId === row.dealerId
              ? 'dealer'
              : null;

        const evidenceUrls = Array.isArray(latestDispute.evidence_urls)
          ? latestDispute.evidence_urls.filter(
              (v): v is string => typeof v === 'string',
            )
          : [];

        disputeFields = {
          disputeReference: disputeId
            ? `DSP-${disputeId.split('-')[0].toUpperCase()}`
            : null,
          disputeFiledBy,
          disputeFiledAt: createdAt,
          disputeReason: issueCategory,
          disputeOutcome: preferredOutcome,
          disputeEvidence: evidenceUrls,
          disputeDescription: description,
        };
      } else {
        disputeFields = {
          disputeReference: null,
          disputeFiledBy: null,
          disputeFiledAt: disputeRaisedAtDate,
          disputeReason: null,
          disputeOutcome: null,
          disputeEvidence: [],
          disputeDescription: null,
        };
      }
    }

    // Verification auto-accept on timer expiry is handled by AuctionSweepService
    // (runs every minute), so reads no longer mutate state here.
    if (!row) return null;

    // Normalised live-tracking milestones (visible to both parties).
    const trackingEvents = await this.db
      .select({
        status: transactionTrackingEventsTable.status,
        description: transactionTrackingEventsTable.description,
        occurredAt: transactionTrackingEventsTable.occurredAt,
      })
      .from(transactionTrackingEventsTable)
      .where(eq(transactionTrackingEventsTable.transactionId, transactionId))
      .orderBy(transactionTrackingEventsTable.occurredAt);

    return {
      ...row,
      ...(disputeFields ?? {}),
      trackingEvents,
    };
  }

  async getTransactionEvents(transactionId: string, userId: string) {
    const [tx] = await this.db
      .select({
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
      })
      .from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.sellerId !== userId && tx.dealerId !== userId) return null;

    const userRole = userId === tx.sellerId ? 'seller' : 'dealer';

    return this.db
      .select()
      .from(transactionEventsTable)
      .where(
        and(
          eq(transactionEventsTable.transactionId, transactionId),
          or(
            isNull(transactionEventsTable.visibleTo),
            eq(transactionEventsTable.visibleTo, userRole),
          ),
        ),
      )
      .orderBy(desc(transactionEventsTable.createdAt));
  }

  async updateTransaction(
    transactionId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    const [tx] = await this.db
      .select({
        status: transactionsTable.status,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        fulfilmentMethod: transactionsTable.fulfilmentMethod,
        paymentStatus: transactionsTable.paymentStatus,
        trackingCarrier: transactionsTable.trackingCarrier,
        trackingProviderId: transactionsTable.trackingProviderId,
        deliveredAt: transactionsTable.deliveredAt,
        verifiedAt: transactionsTable.verifiedAt,
        completedAt: transactionsTable.completedAt,
        meetupProposal: transactionsTable.meetupProposal,
        meetupDetails: transactionsTable.meetupDetails,
        audience: auctionsTable.audience,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(auctionsTable.id, transactionsTable.auctionId),
      )
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.sellerId !== userId && tx.dealerId !== userId) return null;

    if (tx.status === 'cancelled' || tx.status === 'complete') {
      throw new BadRequestException('Transaction is already finalised');
    }

    const actor = userId === tx.sellerId ? 'seller' : 'dealer';

    const requestedStatus =
      typeof data.status === 'string' ? data.status : undefined;

    const [activeDisputeRow] = await this.db
      .select({ id: transactionsTable.id })
      .from(transactionsTable)
      .where(
        and(
          eq(transactionsTable.id, transactionId),
          sql`"dispute_raised_at" is not null`,
        ),
      )
      .limit(1);
    const hasActiveDispute = !!activeDisputeRow;

    if (requestedStatus) {
      if (tx.status === 'frozen') {
        throw new BadRequestException(
          'Transaction is paused — the other party is under review',
        );
      }

      if (hasActiveDispute) {
        throw new BadRequestException(
          'Transaction is under dispute and cannot be advanced',
        );
      }

      validateStatusTransition(
        actor,
        tx.status,
        tx.fulfilmentMethod,
        requestedStatus,
      );
    }

    const TIMESTAMP_FIELDS = [
      'shippedAt',
      'deliveredAt',
      'verifiedAt',
      'completedAt',
      'autoAcceptedAt',
      'disputeRaisedAt',
    ] as const;

    const coerced: Record<string, unknown> = { ...data };
    for (const field of TIMESTAMP_FIELDS) {
      if (typeof coerced[field] === 'string') {
        coerced[field] = new Date(coerced[field] as never);
      }
    }

    // Register a tracker with the provider when the seller first submits
    // tracking. Non-blocking: a failure is surfaced via trackingError but never
    // aborts the transaction — the manual delivery flow stays available.
    const newCarrier =
      typeof data.trackingCarrier === 'string'
        ? data.trackingCarrier
        : undefined;
    const newTrackingNumber =
      typeof data.trackingNumber === 'string' ? data.trackingNumber : undefined;
    if (newCarrier && newTrackingNumber && !tx.trackingProviderId) {
      try {
        const result = await this.tracking.registerTracker(
          newCarrier,
          newTrackingNumber,
        );
        coerced.trackingProviderId = result.trackerId;
        coerced.trackingStatus = result.status ?? 'pre_transit';
        coerced.trackingError = null;
      } catch (err) {
        coerced.trackingError =
          err instanceof Error ? err.message : 'Tracking registration failed';
        console.error(
          '[TransactionsService] tracker registration failed:',
          err,
        );
      }
    }

    const [updated] = await this.db
      .update(transactionsTable)
      .set({
        ...(coerced as Partial<typeof transactionsTable.$inferInsert>),
        updatedAt: new Date(),
      })
      .where(eq(transactionsTable.id, transactionId))
      .returning();

    if (!updated) return null;

    const isCompletion = Boolean(
      !tx.completedAt && (data.completedAt || data.status === 'complete'),
    );

    const emitters = buildUpdateEmitters(
      this.db,
      tx,
      data,
      transactionId,
      actor,
      isCompletion,
      this.notifications,
      {
        sellerId: tx.sellerId,
        dealerId: tx.dealerId,
        audience: tx.audience,
        brand: tx.brand,
        model: tx.model,
      },
    );

    for (const emit of emitters) {
      try {
        await emit();
      } catch (err) {
        console.error('[TransactionsService] event emit failed:', err);
      }
    }

    if (isCompletion) {
      void this.fee.chargeCompletionFees(transactionId).catch((err) => {
        console.error(
          '[TransactionsService] completion fee charge error:',
          err,
        );
      });
    }

    return updated;
  }

  async raiseDispute(
    transactionId: string,
    userId: string,
    payload: {
      issueCategory: string;
      description: string;
      preferredOutcome: string;
      additionalNotes?: string;
    },
    files: Express.Multer.File[] = [],
  ) {
    const [tx] = await this.db
      .select({
        id: transactionsTable.id,
        status: transactionsTable.status,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        revisedPriceProposal: transactionsTable.revisedPriceProposal,
        verificationTimerPausedAt: transactionsTable.verificationTimerPausedAt,
      })
      .from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.sellerId !== userId && tx.dealerId !== userId) return null;

    if (tx.status === 'cancelled') {
      throw new BadRequestException(
        'Cannot raise a dispute on a cancelled transaction',
      );
    }

    const [activeDisputeRow] = await this.db
      .select({ id: transactionsTable.id })
      .from(transactionsTable)
      .where(
        and(
          eq(transactionsTable.id, transactionId),
          sql`"dispute_raised_at" is not null`,
        ),
      )
      .limit(1);

    if (activeDisputeRow) {
      throw new BadRequestException('Transaction is already under dispute');
    }

    if (
      !payload.issueCategory?.trim() ||
      !payload.description?.trim() ||
      !payload.preferredOutcome?.trim()
    ) {
      throw new BadRequestException(
        'issueCategory, description, and preferredOutcome are required',
      );
    }

    let evidenceUrls: string[] = [];
    if (files.length > 0) {
      evidenceUrls = await Promise.all(
        files.map((f) => this.s3.upload(f, 'disputes')),
      );
    }

    const now = new Date();
    const actor = userId === tx.sellerId ? 'seller' : 'dealer';
    const disputeType =
      actor === 'dealer' &&
      tx.status === 'verification' &&
      !tx.revisedPriceProposal
        ? 'verification_rejection'
        : 'mid_transaction';

    await this.db.insert(disputesTable).values({
      transactionId,
      submitterId: userId,
      issueCategory: payload.issueCategory.trim(),
      description: payload.description.trim(),
      preferredOutcome: payload.preferredOutcome.trim(),
      evidenceUrls,
      additionalNotes: payload.additionalNotes?.trim() || null,
      disputeType,
      createdAt: now,
      updatedAt: now,
    });

    const alreadyPaused = !!tx.revisedPriceProposal;
    await this.db
      .update(transactionsTable)
      .set({
        disputeRaisedAt: now,
        updatedAt: now,
        ...(alreadyPaused ? {} : { verificationTimerPausedAt: now }),
      })
      .where(
        and(
          eq(transactionsTable.id, transactionId),
          sql`"dispute_raised_at" is null`,
        ),
      );

    const eventDescription = `${actor === 'seller' ? 'Seller' : 'Dealer'} raised a dispute`;
    await emitTransactionEvent(
      this.db,
      transactionId,
      actor,
      'dispute_raised',
      eventDescription,
    );

    return { ok: true };
  }

  async findTransactionsForSeller(sellerId: string) {
    const dealerUser = alias(userTable, 'dealer_user');
    return this.db
      .select({
        id: transactionsTable.id,
        amount: transactionsTable.amount,
        status: transactionsTable.status,

        disputeRaisedAt: transactionsTable.disputeRaisedAt,
        frozenFromStatus: transactionsTable.frozenFromStatus,
        createdAt: transactionsTable.createdAt,
        updatedAt: transactionsTable.updatedAt,
        auctionId: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        photos: auctionsTable.photos,
        dealerName: dealerUser.name,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .innerJoin(dealerUser, eq(transactionsTable.dealerId, dealerUser.id))
      .where(eq(transactionsTable.sellerId, sellerId))
      .orderBy(desc(transactionsTable.createdAt));
  }

  async findTransactionsForDealer(dealerId: string) {
    const sellerUser = alias(userTable, 'seller_user');
    const dealerUser = alias(userTable, 'dealer_user');
    return this.db
      .select({
        id: transactionsTable.id,
        amount: transactionsTable.amount,
        status: transactionsTable.status,
        sellerId: transactionsTable.sellerId,
        dealerId: transactionsTable.dealerId,
        disputeRaisedAt: transactionsTable.disputeRaisedAt,
        frozenFromStatus: transactionsTable.frozenFromStatus,
        createdAt: transactionsTable.createdAt,
        updatedAt: transactionsTable.updatedAt,
        auctionId: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        photos: auctionsTable.photos,
        audience: auctionsTable.audience,
        sellerName: sellerUser.name,
        dealerName: dealerUser.name,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .innerJoin(sellerUser, eq(transactionsTable.sellerId, sellerUser.id))
      .innerJoin(dealerUser, eq(transactionsTable.dealerId, dealerUser.id))
      .where(
        or(
          eq(transactionsTable.dealerId, dealerId),
          and(
            eq(transactionsTable.sellerId, dealerId),
            eq(auctionsTable.audience, 'dealers'),
          ),
        ),
      )
      .orderBy(desc(transactionsTable.createdAt));
  }

  // Public: feeds the "recently sold" carousel on the seller landing page.
  // No session, no seller/dealer identity in the response — only genuinely
  // completed seller-to-dealer sales (dealer-to-dealer trade sales excluded
  // via the audience filter; disputed-then-resolved sales still count, since
  // dispute history isn't a completion filter).
  async findRecentlySold() {
    const rows = await this.db
      .select({
        id: transactionsTable.id,
        amount: transactionsTable.amount,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        condition: auctionsTable.condition,
        photos: auctionsTable.photos,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .where(
        and(
          eq(transactionsTable.status, 'complete'),
          isNotNull(transactionsTable.completedAt),
          eq(auctionsTable.audience, 'public'),
        ),
      )
      .orderBy(desc(transactionsTable.completedAt))
      .limit(5);

    return rows.map((r) => ({
      id: r.id,
      title: `${r.brand} ${r.model}`.trim(),
      detail: r.reference ? `Ref. ${r.reference} · ${r.condition}` : r.condition,
      price: r.amount,
      photo: r.photos[0] ?? null,
    }));
  }
}
