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
import {
  auctionsTable,
  bidsTable,
  transactionsTable,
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
  ) {}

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
      .leftJoin(bidsTable, eq(bidsTable.auctionId, auctionsTable.id))
      .where(
        and(
          eq(auctionsTable.sellerId, sellerId),
          eq(auctionsTable.status, 'active'),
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
      .where(eq(bidsTable.auctionId, auctionId))
      .orderBy(desc(bidsTable.amount))) as unknown as BidRow[];

    const sellerLat = auction.sellerLat ? parseFloat(auction.sellerLat) : null;
    const sellerLng = auction.sellerLng ? parseFloat(auction.sellerLng) : null;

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
        amount: row.amount,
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
        .where(eq(bidsTable.dealerId, dealerId)),
    );

    const [row] = await this.db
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

    return row ?? null;
  }

  async placeBid(auctionId: string, dealerId: string, amount: number) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException(
        'Bid amount must be a positive integer (GBP)',
      );
    }

    // Auction must be active
    const [auction] = await this.db
      .select({ id: auctionsTable.id, status: auctionsTable.status })
      .from(auctionsTable)
      .where(eq(auctionsTable.id, auctionId))
      .limit(1);

    if (!auction) throw new BadRequestException('Auction not found');
    if (auction.status !== 'active') {
      throw new BadRequestException('Auction is no longer active');
    }

    // Upsert: one bid per dealer per auction
    const [bid] = await this.db
      .insert(bidsTable)
      .values({ auctionId, dealerId, amount })
      .onConflictDoUpdate({
        target: [bidsTable.auctionId, bidsTable.dealerId],
        set: { amount },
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
        fulfilmentSelectedAt: transactionsTable.fulfilmentSelectedAt,
        paymentStatus: transactionsTable.paymentStatus,
        paymentSentAt: transactionsTable.paymentSentAt,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        paymentConfirmedAt: transactionsTable.paymentConfirmedAt,
        trackingCarrier: transactionsTable.trackingCarrier,
        trackingNumber: transactionsTable.trackingNumber,
        shippedAt: transactionsTable.shippedAt,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        trackingUpdatedAt: transactionsTable.trackingUpdatedAt,
        deliveredAt: transactionsTable.deliveredAt,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        meetupProposedAt: transactionsTable.meetupProposedAt,
        meetupProposal: transactionsTable.meetupProposal,
        meetupDetails: transactionsTable.meetupDetails,
        verifiedAt: transactionsTable.verifiedAt,
        completedAt: transactionsTable.completedAt,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        autoAcceptedAt: transactionsTable.autoAcceptedAt,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        disputeRaisedAt: transactionsTable.disputeRaisedAt,
        fulfilmentShip: auctionsTable.fulfilmentShip,
        fulfilmentMeetup: auctionsTable.fulfilmentMeetup,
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

    // Lazy auto-accept: 48h verification window expired with no action
    if (
      row &&
      row.status === 'verification' &&
      row.deliveredAt &&
      !row.disputeRaisedAt &&
      !row.verifiedAt &&
      new Date(row.deliveredAt).getTime() + 48 * 60 * 60 * 1000 < Date.now()
    ) {
      const now = new Date();
      await this.db
        .update(transactionsTable)
        .set({
          status: 'complete',
          verifiedAt: now,
          completedAt: now,
          autoAcceptedAt: now,
          updatedAt: now,
        })
        .where(eq(transactionsTable.id, transactionId));
      return {
        ...row,
        status: 'complete',
        verifiedAt: now,
        completedAt: now,
        autoAcceptedAt: now,
      };
    }

    return row;
  }

  async updateTransaction(
    transactionId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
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

    const TIMESTAMP_FIELDS = [
      'fulfilmentSelectedAt',
      'paymentSentAt',
      'paymentConfirmedAt',
      'shippedAt',
      'trackingUpdatedAt',
      'deliveredAt',
      'verifiedAt',
      'completedAt',
      'autoAcceptedAt',
      'disputeRaisedAt',
      'meetupProposedAt',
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

    return updated ?? null;
  }

  async findTransactionsForSeller(sellerId: string) {
    const dealerUser = alias(userTable, 'dealer_user');
    return this.db
      .select({
        id: transactionsTable.id,
        amount: transactionsTable.amount,
        status: transactionsTable.status,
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
    return this.db
      .select({
        id: transactionsTable.id,
        amount: transactionsTable.amount,
        status: transactionsTable.status,
        createdAt: transactionsTable.createdAt,
        updatedAt: transactionsTable.updatedAt,
        auctionId: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        reference: auctionsTable.reference,
        photos: auctionsTable.photos,
        sellerName: sellerUser.name,
      })
      .from(transactionsTable)
      .innerJoin(
        auctionsTable,
        eq(transactionsTable.auctionId, auctionsTable.id),
      )
      .innerJoin(sellerUser, eq(transactionsTable.sellerId, sellerUser.id))
      .where(eq(transactionsTable.dealerId, dealerId))
      .orderBy(desc(transactionsTable.createdAt));
  }

  async acceptBid(auctionId: string, bidId: string, sellerId: string) {
    const [auction] = await this.db
      .select({ id: auctionsTable.id, status: auctionsTable.status })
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
      .where(eq(bidsTable.dealerId, dealerId))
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

    // CTE: dealer's own active bid per auction
    const myBidCte = this.db.$with('my_bid').as(
      this.db
        .select({
          auctionId: bidsTable.auctionId,
          amount: bidsTable.amount,
        })
        .from(bidsTable)
        .where(eq(bidsTable.dealerId, dealerId)),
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
}
