import { randomUUID } from 'crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  isNull,
  isNotNull,
  lt,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { PostcodesService } from '../postcodes/postcodes.service';
import { StripeService } from '../stripe/stripe.service';
import { FeeService } from '../stripe/fee.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { PromotionsService } from '../promotions/promotions.service';
import {
  auctionsTable,
  bidsTable,
  disputesTable,
  listingFeesTable,
  transactionsTable,
  transactionEventsTable,
  userTable,
} from '../database/schema';
import { CreateAuctionDto } from './dto/create-auction.dto';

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
export class AuctionsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
    private postcodes: PostcodesService,
    private stripe: StripeService,
    private fee: FeeService,
    private settings: PlatformSettingsService,
    private promotions: PromotionsService,
  ) {}

  private async getDealerFeeRate(): Promise<number> {
    return this.settings.getNumber('dealer_fee_rate', 0.02);
  }

  private calcNet(gross: number, rate: number): number {
    return gross - Math.round(gross * rate);
  }

  async create(
    dto: CreateAuctionDto,
    files: Express.Multer.File[],
    sellerId: string,
  ) {
    // 1. Upload all photos to S3 in parallel
    let photoUrls: string[];
    try {
      photoUrls = await Promise.all(files.map((f) => this.s3.upload(f)));
    } catch {
      throw new InternalServerErrorException('Photo upload failed');
    }

    // 2. Resolve seller postcode → lat/lng snapshot
    const [seller] = await this.db
      .select({ postalCode: userTable.postalCode })
      .from(userTable)
      .where(eq(userTable.id, sellerId))
      .limit(1);

    let sellerLatitude: string | null = null;
    let sellerLongitude: string | null = null;

    if (seller?.postalCode) {
      const coords = await this.postcodes.getPostcodeCoordinates(
        seller.postalCode,
      );
      if (coords) {
        sellerLatitude = String(coords.lat);
        sellerLongitude = String(coords.lng);
      } else if (dto.dealerRadiusMiles != null) {
        throw new BadRequestException(
          `Postcode ${seller.postalCode} is unknown or terminated — ` +
            'update your postcode before setting a radius filter.',
        );
      }
    } else if (dto.dealerRadiusMiles != null) {
      throw new BadRequestException(
        'A valid postcode is required to set a dealer radius.',
      );
    }

    // 3. Compute endsAt from duration string or customDays
    const durationDays =
      dto.duration === 'custom' ? dto.customDays : parseInt(dto.duration);
    const endsAt = new Date();
    endsAt.setDate(endsAt.getDate() + durationDays);

    // 4. Insert auction row
    try {
      const [auction] = await this.db
        .insert(auctionsTable)
        .values({
          sellerId,
          brand: dto.brand,
          model: dto.model,
          reference: dto.reference ?? '',
          serial: dto.serial ?? '',
          year: dto.year ?? '',
          condition: dto.condition,
          hasBox: dto.accessories.box,
          hasPapers: dto.accessories.papers,
          description: dto.description ?? '',
          aiValuationMin: dto.aiValuationMin,
          aiValuationMax: dto.aiValuationMax,
          duration: dto.duration,
          customDays: dto.customDays,
          endsAt,
          fulfilmentShip: dto.fulfilment.ship,
          fulfilmentMeetup: dto.fulfilment.meetup,
          photos: photoUrls,
          dealerRadiusMiles: dto.dealerRadiusMiles ?? null,
          sellerLatitude,
          sellerLongitude,
        })
        .returning();

      return { id: auction.id, status: auction.status, endsAt: auction.endsAt };
    } catch (err) {
      console.error(
        '[AuctionsService] DB insert failed, orphaned S3 keys:',
        photoUrls,
        err,
      );
      throw new InternalServerErrorException('Failed to save auction');
    }
  }

  async close(id: string, sellerId: string) {
    const [updated] = await this.db
      .update(auctionsTable)
      .set({ status: 'closed', updatedAt: new Date() })
      .where(
        and(
          eq(auctionsTable.id, id),
          eq(auctionsTable.sellerId, sellerId),
          eq(auctionsTable.status, 'active'),
        ),
      )
      .returning({ id: auctionsTable.id });
    return updated ?? null;
  }

  async findOne(id: string, sellerId: string) {
    const [auction] = await this.db
      .select()
      .from(auctionsTable)
      .where(
        and(eq(auctionsTable.id, id), eq(auctionsTable.sellerId, sellerId)),
      )
      .limit(1);
    return auction ?? null;
  }

  async findMine(sellerId: string) {
    // lazily expire auctions whose endsAt has passed
    await this.db
      .update(auctionsTable)
      .set({ status: 'ended', updatedAt: new Date() })
      .where(
        and(
          eq(auctionsTable.sellerId, sellerId),
          eq(auctionsTable.status, 'active'),
          lt(auctionsTable.endsAt, new Date()),
        ),
      );

    return this.db
      .select({
        id: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        serial: auctionsTable.serial,
        condition: auctionsTable.condition,
        endsAt: auctionsTable.endsAt,
        createdAt: auctionsTable.createdAt,
        photos: auctionsTable.photos,
        aiValuationMin: auctionsTable.aiValuationMin,
        aiValuationMax: auctionsTable.aiValuationMax,
        status: auctionsTable.status,
        bidCount: sql<number>`COUNT(${bidsTable.id})::int`,
      })
      .from(auctionsTable)
      .leftJoin(
        bidsTable,
        and(
          eq(bidsTable.auctionId, auctionsTable.id),
          ne(bidsTable.status, 'cancelled'),
        ),
      )
      .where(
        and(
          eq(auctionsTable.sellerId, sellerId),
          eq(auctionsTable.status, 'active'),
          eq(auctionsTable.audience, 'public'),
        ),
      )
      .groupBy(auctionsTable.id)
      .orderBy(asc(auctionsTable.endsAt));
  }

  async getBids(auctionId: string, sellerId: string) {
    // Verify ownership and get seller coords
    const [auction] = await this.db
      .select({
        id: auctionsTable.id,
        sellerLat: auctionsTable.sellerLatitude,
        sellerLng: auctionsTable.sellerLongitude,
        audience: auctionsTable.audience,
      })
      .from(auctionsTable)
      .where(
        and(
          eq(auctionsTable.id, auctionId),
          eq(auctionsTable.sellerId, sellerId),
        ),
      )
      .limit(1);

    if (!auction) return null;

    interface BidRow {
      id: string;
      amount: number;
      status: string;
      createdAt: Date;
      dealerLat: string | null;
      dealerLng: string | null;
      transactionId: string | null;
    }

    const rows = (await this.db
      .select({
        id: bidsTable.id,
        amount: bidsTable.amount,
        status: bidsTable.status,
        createdAt: bidsTable.createdAt,
        dealerLat: userTable.addressLatitude,
        dealerLng: userTable.addressLongitude,
        transactionId: transactionsTable.id,
      })
      .from(bidsTable)
      .innerJoin(userTable, eq(bidsTable.dealerId, userTable.id))
      .leftJoin(transactionsTable, eq(transactionsTable.bidId, bidsTable.id))
      .where(
        and(
          eq(bidsTable.auctionId, auctionId),
          ne(bidsTable.status, 'cancelled'),
        ),
      )
      .orderBy(desc(bidsTable.amount))) as unknown as BidRow[];

    const sellerLat = auction.sellerLat ? parseFloat(auction.sellerLat) : null;
    const sellerLng = auction.sellerLng ? parseFloat(auction.sellerLng) : null;
    const dealerFeeRate = await this.getDealerFeeRate();

    return rows.map((row) => {
      let distanceMiles: number | null = null;
      if (
        sellerLat !== null &&
        sellerLng !== null &&
        row.dealerLat &&
        row.dealerLng
      ) {
        const dLat = parseFloat(row.dealerLat);
        const dLng = parseFloat(row.dealerLng);
        const R = 3959; // earth radius in miles
        const lat1 = (sellerLat * Math.PI) / 180;
        const lat2 = (dLat * Math.PI) / 180;
        const dLatR = ((dLat - sellerLat) * Math.PI) / 180;
        const dLngR = ((dLng - sellerLng) * Math.PI) / 180;
        const a =
          Math.sin(dLatR / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLngR / 2) ** 2;
        distanceMiles = Math.round(
          R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)),
        );
      }

      return {
        id: row.id,
        amount:
          auction.audience === 'dealers'
            ? row.amount
            : this.calcNet(row.amount, dealerFeeRate),
        status: row.status,
        createdAt: row.createdAt,
        transactionId: row.transactionId,
        distanceMiles,
      };
    });
  }

  async findOneForDealer(id: string, dealerId: string) {
    const myBidCte = this.db.$with('my_bid').as(
      this.db
        .select({
          auctionId: bidsTable.auctionId,
          amount: bidsTable.amount,
        })
        .from(bidsTable)
        .where(
          and(
            eq(bidsTable.dealerId, dealerId),
            ne(bidsTable.status, 'cancelled'),
          ),
        ),
    );

    const [row] = await this.db
      .with(myBidCte)
      .select({
        id: auctionsTable.id,
        sellerId: auctionsTable.sellerId,
        audience: auctionsTable.audience,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        serial: auctionsTable.serial,
        year: auctionsTable.year,
        condition: auctionsTable.condition,
        hasBox: auctionsTable.hasBox,
        hasPapers: auctionsTable.hasPapers,
        description: auctionsTable.description,
        endsAt: auctionsTable.endsAt,
        createdAt: auctionsTable.createdAt,
        photos: auctionsTable.photos,
        fulfilmentShip: auctionsTable.fulfilmentShip,
        fulfilmentMeetup: auctionsTable.fulfilmentMeetup,
        status: auctionsTable.status,
        myBidAmount: myBidCte.amount,
      })
      .from(auctionsTable)
      .leftJoin(myBidCte, eq(myBidCte.auctionId, auctionsTable.id))
      .where(eq(auctionsTable.id, id))
      .limit(1);

    if (!row) return null;
    return { ...row, isOwnListing: row.sellerId === dealerId };
  }

  async placeBid(auctionId: string, dealerId: string, amount: number) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException(
        'Bid amount must be a positive integer (GBP)',
      );
    }

    // Auction must be active
    const [auction] = await this.db
      .select({
        id: auctionsTable.id,
        status: auctionsTable.status,
        sellerId: auctionsTable.sellerId,
        audience: auctionsTable.audience,
      })
      .from(auctionsTable)
      .where(eq(auctionsTable.id, auctionId))
      .limit(1);

    if (!auction) throw new BadRequestException('Auction not found');
    if (auction.status !== 'active') {
      throw new BadRequestException('Auction is no longer active');
    }
    if (auction.sellerId === dealerId) {
      throw new BadRequestException('You cannot bid on your own listing');
    }

    // Enforce minimum increment on dealer-to-dealer auctions.
    // Compare against the highest active bid from OTHER dealers only —
    // a dealer updating their own existing bid shouldn't be blocked by it.
    if (auction.audience === 'dealers') {
      const minIncrement = await this.settings.getNumber(
        'dealer_bid_min_increment_gbp',
        100,
      );
      const [highestOther] = await this.db
        .select({ amount: bidsTable.amount })
        .from(bidsTable)
        .where(
          and(
            eq(bidsTable.auctionId, auctionId),
            eq(bidsTable.status, 'active'),
            ne(bidsTable.dealerId, dealerId),
          ),
        )
        .orderBy(desc(bidsTable.amount))
        .limit(1);

      if (highestOther && amount < highestOther.amount + minIncrement) {
        throw new BadRequestException(
          `Bid must be at least £${highestOther.amount + minIncrement}`,
        );
      }
    }

    // Upsert: one bid per dealer per auction
    const [bid] = await this.db
      .insert(bidsTable)
      .values({ auctionId, dealerId, amount })
      .onConflictDoUpdate({
        target: [bidsTable.auctionId, bidsTable.dealerId],
        set: { amount, status: 'active', cancellationReason: null },
      })
      .returning({ id: bidsTable.id, amount: bidsTable.amount });

    return bid;
  }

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

    // Lazy auto-accept: verification window expired with no action
    const autoAcceptHours = await this.settings.getNumber(
      'verification_auto_accept_hours',
      48,
    );
    if (
      row &&
      row.status === 'verification' &&
      row.deliveredAt &&
      !row.disputeRaisedAt &&
      !row.revisedPriceProposal &&
      !row.verifiedAt &&
      (() => {
        const activePausedMs = row.verificationTimerPausedAt
          ? Date.now() -
            new Date(String(row.verificationTimerPausedAt)).getTime()
          : 0;
        const totalPausedMs =
          (Number(row.verificationTimerPausedMs) || 0) + activePausedMs;
        return (
          new Date(row.deliveredAt).getTime() +
            totalPausedMs +
            autoAcceptHours * 60 * 60 * 1000 <
          Date.now()
        );
      })()
    ) {
      const now = new Date();
      await this.db
        .update(transactionsTable)
        .set({
          status: 'payment',
          verifiedAt: now,
          autoAcceptedAt: now,
          updatedAt: now,
        })
        .where(eq(transactionsTable.id, transactionId));
      try {
        await this.emitEvent(
          transactionId,
          'system',
          'auto_accepted',
          `Verification auto-accepted after ${autoAcceptHours}h — proceeding to payment`,
        );
      } catch (err) {
        console.error('[AuctionsService] auto-accept event emit failed:', err);
      }
      return {
        ...row,
        status: 'payment',
        verifiedAt: now,
        autoAcceptedAt: now,
        ...(disputeFields ?? {}),
      };
    }

    if (!row) return null;
    return {
      ...row,
      ...(disputeFields ?? {}),
    };
  }

  private async emitEvent(
    transactionId: string,
    actor: string,
    event: string,
    description: string,
    visibleTo?: string,
  ) {
    await this.db.insert(transactionEventsTable).values({
      transactionId,
      actor,
      event,
      description,
      ...(visibleTo !== undefined ? { visibleTo } : {}),
    });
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
        deliveredAt: transactionsTable.deliveredAt,
        verifiedAt: transactionsTable.verifiedAt,
        completedAt: transactionsTable.completedAt,
        meetupProposal: transactionsTable.meetupProposal,
        meetupDetails: transactionsTable.meetupDetails,
      })
      .from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);

    if (!tx) return null;
    if (tx.sellerId !== userId && tx.dealerId !== userId) return null;

    if (tx.status === 'cancelled' || tx.status === 'completed') {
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

      const isMeetup = tx.fulfilmentMethod === 'meetup';
      const isShip = tx.fulfilmentMethod === 'ship';
      const isCurrent = (...states: string[]) => states.includes(tx.status);

      switch (requestedStatus) {
        case 'fulfilment_selected': {
          if (actor !== 'seller' || !isCurrent('deal_agreed', 'pending')) {
            throw new BadRequestException(
              'Invalid transition to fulfilment_selected',
            );
          }
          break;
        }
        case 'payment': {
          if (actor !== 'dealer' || !isShip || !isCurrent('verification')) {
            throw new BadRequestException('Invalid transition to payment');
          }
          break;
        }
        case 'delivery': {
          if (
            actor !== 'seller' ||
            !isShip ||
            !isCurrent('shipping', 'fulfilment_selected')
          ) {
            throw new BadRequestException('Invalid transition to delivery');
          }
          break;
        }
        case 'verification': {
          if (actor !== 'dealer' || !isShip || !isCurrent('delivery')) {
            throw new BadRequestException('Invalid transition to verification');
          }
          break;
        }
        case 'verify_watch': {
          if (
            actor !== 'dealer' ||
            !isMeetup ||
            !isCurrent('fulfilment_selected', 'verify_watch')
          ) {
            throw new BadRequestException('Invalid transition to verify_watch');
          }
          break;
        }
        case 'complete': {
          if (isShip) {
            if (actor !== 'seller' || !isCurrent('payment')) {
              throw new BadRequestException(
                'Invalid transition to complete from shipping path',
              );
            }
          } else if (isMeetup) {
            if (actor !== 'dealer' || !isCurrent('verify_watch')) {
              throw new BadRequestException(
                'Invalid transition to complete from meetup path',
              );
            }
          } else {
            throw new BadRequestException(
              'Fulfilment method must be selected before completion',
            );
          }
          break;
        }
        default:
          throw new BadRequestException(
            `Unsupported status transition target: ${requestedStatus}`,
          );
      }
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

    const [updated] = await this.db
      .update(transactionsTable)
      .set({
        ...(coerced as Partial<typeof transactionsTable.$inferInsert>),
        updatedAt: new Date(),
      })
      .where(eq(transactionsTable.id, transactionId))
      .returning();

    if (!updated) return null;

    // Emit events based on state transitions.
    // Keep insertion order deterministic for the activity log.
    const emitters: Array<() => Promise<void>> = [];

    const newFulfilment = data.fulfilmentMethod as string | undefined;
    if (!tx.fulfilmentMethod && newFulfilment) {
      const method =
        newFulfilment === 'ship' ? 'Ship by Post' : 'Meet in Person';
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'fulfilment_selected',
          `Seller selected fulfilment: ${method}`,
        ),
      );
    }

    const newPaymentStatus = data.paymentStatus as string | undefined;
    if (!tx.paymentStatus && newPaymentStatus === 'sent') {
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'payment_sent',
          'Dealer marked payment as sent',
        ),
      );
    }
    if (tx.paymentStatus !== 'received' && newPaymentStatus === 'received') {
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'payment_confirmed',
          'Seller confirmed payment received',
        ),
      );
    }

    const newCarrier = data.trackingCarrier as string | undefined;
    const newTrackingNum = data.trackingNumber as string | undefined;
    if (newCarrier) {
      if (!tx.trackingCarrier) {
        emitters.push(() =>
          this.emitEvent(
            transactionId,
            actor,
            'tracking_submitted',
            `Seller submitted tracking: ${newCarrier} ${newTrackingNum ?? ''}`,
          ),
        );
      } else {
        emitters.push(() =>
          this.emitEvent(
            transactionId,
            actor,
            'tracking_updated',
            `Seller updated tracking: ${newCarrier} ${newTrackingNum ?? ''}`,
          ),
        );
      }
    }

    if (!tx.deliveredAt && data.deliveredAt) {
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'delivery_confirmed',
          'Dealer confirmed delivery received',
        ),
      );
    }

    if (!tx.verifiedAt && data.verifiedAt && !data.autoAcceptedAt) {
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'watch_verified',
          'Dealer accepted the watch',
        ),
      );
    }

    const newProposal = data.meetupProposal as
      | { status?: string; location?: string; dateTime?: string }
      | null
      | undefined;

    if (newProposal && newProposal.status === 'pending') {
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'meetup_proposed',
          `Seller proposed meetup at ${newProposal.location} — ${newProposal.dateTime}`,
        ),
      );
    }
    if (newProposal?.status === 'accepted' && !tx.meetupDetails) {
      const actorLabel = actor === 'dealer' ? 'Dealer' : 'Seller';
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'meetup_accepted',
          `${actorLabel} accepted meetup`,
        ),
      );
    }

    const currentProposal = tx.meetupProposal as { status?: string } | null;

    if (
      newProposal?.status === 'declined' &&
      currentProposal?.status === 'pending'
    ) {
      const actorLabel = actor === 'dealer' ? 'Dealer' : 'Seller';
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'meetup_declined',
          `${actorLabel} declined meetup`,
        ),
      );
    }

    if (data.meetupProposal === null && currentProposal?.status === 'pending') {
      const actorLabel = actor === 'dealer' ? 'Dealer' : 'Seller';
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          actor,
          'meetup_declined',
          `${actorLabel} declined meetup`,
        ),
      );
    }

    const isCompletion =
      !tx.completedAt && (data.completedAt || data.status === 'complete');

    if (isCompletion) {
      emitters.push(() =>
        this.emitEvent(
          transactionId,
          'system',
          'transaction_complete',
          'Transaction complete',
        ),
      );
    }

    for (const emit of emitters) {
      try {
        await emit();
      } catch (err) {
        console.error('[AuctionsService] event emit failed:', err);
      }
    }

    if (isCompletion) {
      void this.fee.chargeCompletionFees(transactionId).catch((err) => {
        console.error('[AuctionsService] completion fee charge error:', err);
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
      throw new BadRequestException('Cannot raise a dispute on a cancelled transaction');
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
    await this.db.insert(disputesTable).values({
      transactionId,
      submitterId: userId,
      issueCategory: payload.issueCategory.trim(),
      description: payload.description.trim(),
      preferredOutcome: payload.preferredOutcome.trim(),
      evidenceUrls,
      additionalNotes: payload.additionalNotes?.trim() || null,
      createdAt: now,
    });

    const actor = userId === tx.sellerId ? 'seller' : 'dealer';
    const rejectingProposal = actor === 'seller' && !!tx.revisedPriceProposal;
    const alreadyPaused = !!tx.revisedPriceProposal;
    await this.db
      .update(transactionsTable)
      .set({
        disputeRaisedAt: now,
        updatedAt: now,
        ...(alreadyPaused ? {} : { verificationTimerPausedAt: now }),
        ...(rejectingProposal ? { revisedPriceProposal: null } : {}),
      })
      .where(
        and(
          eq(transactionsTable.id, transactionId),
          sql`"dispute_raised_at" is null`,
        ),
      );

    const eventDescription = rejectingProposal
      ? 'Seller rejected revised price and raised a dispute'
      : `${actor === 'seller' ? 'Seller' : 'Dealer'} raised a dispute`;
    await this.emitEvent(
      transactionId,
      actor,
      'dispute_raised',
      eventDescription,
    );

    return { ok: true };
  }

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

    const dealerFeeRate = await this.getDealerFeeRate();
    await this.emitEvent(
      transactionId,
      'dealer',
      'revised_price_proposed',
      `Dealer proposed revised price: £${tx.audience === 'dealers' ? payload.amount : this.calcNet(payload.amount, dealerFeeRate)} — ${payload.reason.trim()}`,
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

    await this.emitEvent(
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

    const dealerFeeRate = await this.getDealerFeeRate();
    await this.emitEvent(
      transactionId,
      'seller',
      'revised_price_accepted',
      `Seller accepted revised price: £${tx.audience === 'dealers' ? revisedAmount : this.calcNet(revisedAmount, dealerFeeRate)}`,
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

    await this.emitEvent(
      transactionId,
      'seller',
      'revised_price_rejected',
      'Seller rejected revised price proposal',
    );

    return updated;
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

  async acceptBid(auctionId: string, bidId: string, sellerId: string) {
    const [auction] = await this.db
      .select({
        id: auctionsTable.id,
        status: auctionsTable.status,
        audience: auctionsTable.audience,
      })
      .from(auctionsTable)
      .where(
        and(
          eq(auctionsTable.id, auctionId),
          eq(auctionsTable.sellerId, sellerId),
        ),
      )
      .limit(1);

    if (!auction) return null;
    if (!['active', 'ended'].includes(auction.status)) {
      throw new BadRequestException(
        'Bid cannot be accepted in this auction state',
      );
    }

    // D2D auctions: no completion fees, so payment method validation is irrelevant
    if (auction.audience !== 'dealers') {
      await this.stripe.validatePaymentMethod(sellerId);
    }

    // Guard: cannot accept a frozen bid
    const [bidRow] = await this.db
      .select({ status: bidsTable.status })
      .from(bidsTable)
      .where(and(eq(bidsTable.id, bidId), eq(bidsTable.auctionId, auctionId)))
      .limit(1);

    if (!bidRow) return null;
    if (bidRow.status === 'frozen') {
      throw new BadRequestException(
        'This bid is paused — the bidder is under review',
      );
    }

    // Accept winning bid
    const [accepted] = await this.db
      .update(bidsTable)
      .set({ status: 'accepted' })
      .where(and(eq(bidsTable.id, bidId), eq(bidsTable.auctionId, auctionId)))
      .returning({
        id: bidsTable.id,
        amount: bidsTable.amount,
        dealerId: bidsTable.dealerId,
      });

    if (!accepted) return null;

    // Decline all other bids
    await this.db
      .update(bidsTable)
      .set({ status: 'declined' })
      .where(and(eq(bidsTable.auctionId, auctionId), ne(bidsTable.id, bidId)));

    // Close auction
    await this.db
      .update(auctionsTable)
      .set({ status: 'sold', updatedAt: new Date() })
      .where(eq(auctionsTable.id, auctionId));

    // Create transaction
    const transactionId = randomUUID();
    await this.db.insert(transactionsTable).values({
      id: transactionId,
      auctionId,
      sellerId,
      dealerId: accepted.dealerId,
      bidId: accepted.id,
      amount: accepted.amount,
      status: 'deal_agreed',
    });

    await this.emitEvent(
      transactionId,
      'system',
      'deal_agreed',
      'Deal agreed between both parties',
    );

    return { transactionId };
  }

  async findBidsForDealer(dealerId: string) {
    // Lazily expire auctions before returning bid history
    await this.db
      .update(auctionsTable)
      .set({ status: 'ended', updatedAt: new Date() })
      .where(
        and(
          eq(auctionsTable.status, 'active'),
          lt(auctionsTable.endsAt, new Date()),
        ),
      );

    const bids = await this.db
      .select({
        id: bidsTable.id,
        amount: bidsTable.amount,
        status: bidsTable.status,
        createdAt: bidsTable.createdAt,
        auctionId: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        serial: auctionsTable.serial,
        photos: auctionsTable.photos,
        endsAt: auctionsTable.endsAt,
        auctionStatus: auctionsTable.status,
      })
      .from(bidsTable)
      .innerJoin(auctionsTable, eq(bidsTable.auctionId, auctionsTable.id))
      .where(
        and(
          eq(bidsTable.dealerId, dealerId),
          ne(bidsTable.status, 'cancelled'),
        ),
      )
      .orderBy(desc(bidsTable.createdAt));

    // Separate query — avoids transactionsTable join type issues

    const txRows = (await this.db
      .select({
        auctionId: transactionsTable.auctionId,
        id: transactionsTable.id,
      })
      .from(transactionsTable)
      .where(eq(transactionsTable.dealerId, dealerId))) as unknown as {
      auctionId: string;
      id: string;
    }[];

    const txByAuction = new Map(txRows.map((r) => [r.auctionId, r.id]));

    return bids.map((bid) => ({
      ...bid,
      transactionId: txByAuction.get(bid.auctionId) ?? null,
    }));
  }

  async removeBid(auctionId: string, dealerId: string) {
    const [auction] = await this.db
      .select({ status: auctionsTable.status })
      .from(auctionsTable)
      .where(eq(auctionsTable.id, auctionId))
      .limit(1);
    if (auction?.status === 'frozen') {
      throw new BadRequestException(
        'Auction is paused — the auction owner is under review',
      );
    }

    const [deleted] = await this.db
      .delete(bidsTable)
      .where(
        and(
          eq(bidsTable.auctionId, auctionId),
          eq(bidsTable.dealerId, dealerId),
        ),
      )
      .returning({ id: bidsTable.id });
    return deleted ?? null;
  }

  async findForDealer(dealerId: string) {
    const [dealer] = await this.db
      .select({
        lat: userTable.addressLatitude,
        lng: userTable.addressLongitude,
      })
      .from(userTable)
      .where(eq(userTable.id, dealerId))
      .limit(1);

    if (!dealer?.lat || !dealer?.lng) {
      throw new BadRequestException(
        'Dealer address not set. Complete your profile before browsing auctions.',
      );
    }

    const dealerLat = parseFloat(dealer.lat);
    const dealerLng = parseFloat(dealer.lng);
    // lng degree length at dealer latitude — constant for this query
    const lngDegreeMiles =
      Math.abs(Math.cos((dealerLat * Math.PI) / 180)) * 69.0;

    // Lazily expire any auctions whose endsAt has passed
    await this.db
      .update(auctionsTable)
      .set({ status: 'ended', updatedAt: new Date() })
      .where(
        and(
          eq(auctionsTable.status, 'active'),
          lt(auctionsTable.endsAt, new Date()),
        ),
      );

    // CTE: dealer's own non-cancelled bid per auction
    const myBidCte = this.db.$with('my_bid').as(
      this.db
        .select({
          auctionId: bidsTable.auctionId,
          amount: bidsTable.amount,
        })
        .from(bidsTable)
        .where(
          and(
            eq(bidsTable.dealerId, dealerId),
            ne(bidsTable.status, 'cancelled'),
          ),
        ),
    );

    return this.db
      .with(myBidCte)
      .select({
        id: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        serial: auctionsTable.serial,
        year: auctionsTable.year,
        condition: auctionsTable.condition,
        hasBox: auctionsTable.hasBox,
        hasPapers: auctionsTable.hasPapers,
        endsAt: auctionsTable.endsAt,
        createdAt: auctionsTable.createdAt,
        photos: auctionsTable.photos,
        fulfilmentShip: auctionsTable.fulfilmentShip,
        fulfilmentMeetup: auctionsTable.fulfilmentMeetup,
        // null when dealer has not bid on this auction
        myBidAmount: myBidCte.amount,
      })
      .from(auctionsTable)
      .leftJoin(myBidCte, eq(myBidCte.auctionId, auctionsTable.id))
      .where(
        and(
          eq(auctionsTable.status, 'active'),
          eq(auctionsTable.audience, 'public'),
          or(
            isNull(auctionsTable.dealerRadiusMiles),
            and(
              isNotNull(auctionsTable.sellerLatitude),
              isNotNull(auctionsTable.sellerLongitude),
              // Bounding box pre-filter — cheap arithmetic before expensive trig
              sql`CAST(${auctionsTable.sellerLatitude} AS FLOAT)
                BETWEEN ${dealerLat} - CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / 69.0
                    AND ${dealerLat} + CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / 69.0`,
              sql`CAST(${auctionsTable.sellerLongitude} AS FLOAT)
                BETWEEN ${dealerLng} - CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / ${lngDegreeMiles}
                    AND ${dealerLng} + CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / ${lngDegreeMiles}`,
              // Exact Haversine — runs only on bounding box survivors
              sql`3959.0 * 2.0 * ASIN(SQRT(
                POWER(SIN(RADIANS(
                  (CAST(${auctionsTable.sellerLatitude} AS FLOAT) - ${dealerLat}) / 2.0
                )), 2) +
                COS(RADIANS(${dealerLat})) *
                COS(RADIANS(CAST(${auctionsTable.sellerLatitude} AS FLOAT))) *
                POWER(SIN(RADIANS(
                  (CAST(${auctionsTable.sellerLongitude} AS FLOAT) - ${dealerLng}) / 2.0
                )), 2)
              )) <= CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT)`,
            ),
          ),
        ),
      )
      .orderBy(asc(auctionsTable.endsAt));
  }

  async getDealerAuctionBids(auctionId: string, dealerId: string) {
    const [auction] = await this.db
      .select({ audience: auctionsTable.audience })
      .from(auctionsTable)
      .where(eq(auctionsTable.id, auctionId))
      .limit(1);

    if (!auction || auction.audience !== 'dealers') return null;

    const rows = await this.db
      .select({
        id: bidsTable.id,
        dealerId: bidsTable.dealerId,
        amount: bidsTable.amount,
        status: bidsTable.status,
        createdAt: bidsTable.createdAt,
      })
      .from(bidsTable)
      .where(
        and(
          eq(bidsTable.auctionId, auctionId),
          ne(bidsTable.status, 'cancelled'),
        ),
      )
      .orderBy(desc(bidsTable.amount));

    // Assign opaque labels in order of each dealer's first bid (chronological)
    const firstSeen = new Map<string, Date>();
    for (const row of [...rows].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    )) {
      if (!firstSeen.has(row.dealerId))
        firstSeen.set(row.dealerId, row.createdAt);
    }
    const ordered = [...firstSeen.entries()].sort(
      ([, a], [, b]) => a.getTime() - b.getTime(),
    );
    const labelMap = new Map(
      ordered.map(([id], i) => [id, `Dealer ${String.fromCharCode(65 + i)}`]),
    );

    const highestActive = rows.find((r) => r.status === 'active');

    return rows.map((r) => ({
      label: labelMap.get(r.dealerId) ?? 'Dealer ?',
      amount: r.amount,
      createdAt: r.createdAt,
      status: r.status,
      isOwn: r.dealerId === dealerId,
      isHighest: r.id === highestActive?.id,
    }));
  }

  async findMyDealerListings(dealerId: string) {
    await this.db
      .update(auctionsTable)
      .set({ status: 'ended', updatedAt: new Date() })
      .where(
        and(
          eq(auctionsTable.sellerId, dealerId),
          eq(auctionsTable.status, 'active'),
          lt(auctionsTable.endsAt, new Date()),
        ),
      );

    return this.db
      .select({
        id: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        serial: auctionsTable.serial,
        condition: auctionsTable.condition,
        endsAt: auctionsTable.endsAt,
        createdAt: auctionsTable.createdAt,
        photos: auctionsTable.photos,
        status: auctionsTable.status,
        bidCount: sql<number>`COUNT(${bidsTable.id})::int`,
      })
      .from(auctionsTable)
      .leftJoin(
        bidsTable,
        and(
          eq(bidsTable.auctionId, auctionsTable.id),
          ne(bidsTable.status, 'cancelled'),
        ),
      )
      .where(
        and(
          eq(auctionsTable.sellerId, dealerId),
          eq(auctionsTable.audience, 'dealers'),
          eq(auctionsTable.status, 'active'),
        ),
      )
      .groupBy(auctionsTable.id)
      .orderBy(asc(auctionsTable.endsAt));
  }

  // ─── Dealer listings (audience: 'dealers') ───────────────────────────────

  async getListingFeePence(): Promise<number> {
    return this.settings.getNumber('dealer_listing_fee_pence', 5000);
  }

  getActivePromo() {
    return this.promotions.getActivePromo();
  }

  applyPromoDiscount(basePence: number, discountPercent: number): number {
    return this.promotions.applyDiscount(basePence, discountPercent);
  }

  async getDealerBidMinIncrement(): Promise<number> {
    return this.settings.getNumber('dealer_bid_min_increment_gbp', 100);
  }

  async createDealerListing(
    dto: CreateAuctionDto,
    files: Express.Multer.File[],
    dealerId: string,
  ) {
    // 1. Upload photos first — most likely failure point; no charge if this fails
    let photoUrls: string[];
    try {
      photoUrls = await Promise.all(files.map((f) => this.s3.upload(f)));
    } catch {
      throw new InternalServerErrorException('Photo upload failed');
    }

    // 2. Resolve dealer address coords for the radius filter
    const [dealer] = await this.db
      .select({
        lat: userTable.addressLatitude,
        lng: userTable.addressLongitude,
      })
      .from(userTable)
      .where(eq(userTable.id, dealerId))
      .limit(1);

    let sellerLatitude: string | null = null;
    let sellerLongitude: string | null = null;

    if (dealer?.lat && dealer?.lng) {
      sellerLatitude = dealer.lat;
      sellerLongitude = dealer.lng;
    } else if (dto.dealerRadiusMiles != null) {
      throw new BadRequestException(
        'Set your address before using a radius filter.',
      );
    }

    // 3. Compute endsAt
    const durationDays =
      dto.duration === 'custom' ? dto.customDays : parseInt(dto.duration);
    const endsAt = new Date();
    endsAt.setDate(endsAt.getDate() + durationDays);

    // 4. Charge listing fee — if this throws, no auction is created
    const basePence = await this.getListingFeePence();
    const activePromo = await this.promotions.getActivePromo();
    const feePence = activePromo
      ? this.promotions.applyDiscount(basePence, activePromo.discountPercent)
      : basePence;

    let paymentIntentId: string | null = null;
    if (feePence > 0) {
      paymentIntentId = await this.stripe.chargeListingFee(
        dealerId,
        feePence,
        randomUUID(),
      );
    }

    // 5. Insert auction + listing_fee record
    try {
      const [auction] = await this.db
        .insert(auctionsTable)
        .values({
          sellerId: dealerId,
          audience: 'dealers',
          brand: dto.brand,
          model: dto.model,
          reference: dto.reference ?? '',
          serial: dto.serial ?? '',
          year: dto.year ?? '',
          condition: dto.condition,
          hasBox: dto.accessories.box,
          hasPapers: dto.accessories.papers,
          description: dto.description ?? '',
          aiValuationMin: dto.aiValuationMin,
          aiValuationMax: dto.aiValuationMax,
          duration: dto.duration,
          customDays: dto.customDays,
          endsAt,
          fulfilmentShip: dto.fulfilment.ship,
          fulfilmentMeetup: dto.fulfilment.meetup,
          photos: photoUrls,
          dealerRadiusMiles: dto.dealerRadiusMiles ?? null,
          sellerLatitude,
          sellerLongitude,
        })
        .returning();

      await this.db.insert(listingFeesTable).values({
        auctionId: auction.id,
        dealerId,
        promoId: activePromo?.id ?? null,
        amountPence: feePence,
        stripePaymentIntentId: paymentIntentId,
      });

      return { id: auction.id, status: auction.status, endsAt: auction.endsAt };
    } catch (err) {
      console.error(
        '[AuctionsService] dealer listing DB insert failed (charge already taken), PI:',
        paymentIntentId,
        err,
      );
      throw new InternalServerErrorException('Failed to save listing');
    }
  }

  async findDealerListingsForDealer(dealerId: string) {
    const [dealer] = await this.db
      .select({
        lat: userTable.addressLatitude,
        lng: userTable.addressLongitude,
      })
      .from(userTable)
      .where(eq(userTable.id, dealerId))
      .limit(1);

    if (!dealer?.lat || !dealer?.lng) {
      throw new BadRequestException(
        'Dealer address not set. Complete your profile before browsing auctions.',
      );
    }

    const dealerLat = parseFloat(dealer.lat);
    const dealerLng = parseFloat(dealer.lng);
    const lngDegreeMiles =
      Math.abs(Math.cos((dealerLat * Math.PI) / 180)) * 69.0;

    await this.db
      .update(auctionsTable)
      .set({ status: 'ended', updatedAt: new Date() })
      .where(
        and(
          eq(auctionsTable.status, 'active'),
          lt(auctionsTable.endsAt, new Date()),
        ),
      );

    const myBidCte = this.db.$with('my_bid').as(
      this.db
        .select({
          auctionId: bidsTable.auctionId,
          amount: bidsTable.amount,
        })
        .from(bidsTable)
        .where(
          and(
            eq(bidsTable.dealerId, dealerId),
            ne(bidsTable.status, 'cancelled'),
          ),
        ),
    );

    const rows = await this.db
      .with(myBidCte)
      .select({
        id: auctionsTable.id,
        sellerId: auctionsTable.sellerId,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        serial: auctionsTable.serial,
        year: auctionsTable.year,
        condition: auctionsTable.condition,
        hasBox: auctionsTable.hasBox,
        hasPapers: auctionsTable.hasPapers,
        endsAt: auctionsTable.endsAt,
        createdAt: auctionsTable.createdAt,
        photos: auctionsTable.photos,
        fulfilmentShip: auctionsTable.fulfilmentShip,
        fulfilmentMeetup: auctionsTable.fulfilmentMeetup,
        myBidAmount: myBidCte.amount,
      })
      .from(auctionsTable)
      .leftJoin(myBidCte, eq(myBidCte.auctionId, auctionsTable.id))
      .where(
        and(
          eq(auctionsTable.status, 'active'),
          eq(auctionsTable.audience, 'dealers'),
          ne(auctionsTable.sellerId, dealerId),
          or(
            isNull(auctionsTable.dealerRadiusMiles),
            and(
              isNotNull(auctionsTable.sellerLatitude),
              isNotNull(auctionsTable.sellerLongitude),
              sql`CAST(${auctionsTable.sellerLatitude} AS FLOAT)
                BETWEEN ${dealerLat} - CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / 69.0
                    AND ${dealerLat} + CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / 69.0`,
              sql`CAST(${auctionsTable.sellerLongitude} AS FLOAT)
                BETWEEN ${dealerLng} - CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / ${lngDegreeMiles}
                    AND ${dealerLng} + CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT) / ${lngDegreeMiles}`,
              sql`3959.0 * 2.0 * ASIN(SQRT(
                POWER(SIN(RADIANS(
                  (CAST(${auctionsTable.sellerLatitude} AS FLOAT) - ${dealerLat}) / 2.0
                )), 2) +
                COS(RADIANS(${dealerLat})) *
                COS(RADIANS(CAST(${auctionsTable.sellerLatitude} AS FLOAT))) *
                POWER(SIN(RADIANS(
                  (CAST(${auctionsTable.sellerLongitude} AS FLOAT) - ${dealerLng}) / 2.0
                )), 2)
              )) <= CAST(${auctionsTable.dealerRadiusMiles} AS FLOAT)`,
            ),
          ),
        ),
      )
      .orderBy(asc(auctionsTable.endsAt));

    return rows.map((r) => ({ ...r, isOwnListing: r.sellerId === dealerId }));
  }
}
