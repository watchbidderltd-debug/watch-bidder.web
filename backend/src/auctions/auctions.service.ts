import { randomUUID } from 'crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  isNotNull,
  lt,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { PostcodesService } from '../postcodes/postcodes.service';
import { StripeService } from '../stripe/stripe.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { PromotionsService } from '../promotions/promotions.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InventoryService } from '../inventory/inventory.service';
import {
  auctionsTable,
  bidsTable,
  dealerApplicationsTable,
  funnelDraftsTable,
  listingFeesTable,
  userTable,
} from '../database/schema';
import { CreateAuctionDto } from './dto/create-auction.dto';
import { durationToMs, ownerIdentity } from './auction-utils';
import { dealerBidsLink } from './notification-helpers';

@Injectable()
export class AuctionsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
    private postcodes: PostcodesService,
    private stripe: StripeService,
    private settings: PlatformSettingsService,
    private promotions: PromotionsService,
    private notifications: NotificationsService,
    private inventory: InventoryService,
  ) {}

  async create(
    dto: CreateAuctionDto,
    files: Express.Multer.File[],
    sellerId: string,
  ) {
    // 1. Upload any newly added photos to S3 in parallel
    let uploadedUrls: string[];
    try {
      uploadedUrls = await Promise.all(files.map((f) => this.s3.upload(f)));
    } catch {
      throw new InternalServerErrorException('Photo upload failed');
    }

    // 1b. Re-list: copy the kept prior-auction photos to fresh keys so the new
    // auction owns its own S3 objects (original auction left untouched).
    let copiedUrls: string[] = [];
    if (dto.relistFrom && dto.existingPhotos?.length) {
      const [source] = await this.db
        .select({
          sellerId: auctionsTable.sellerId,
          photos: auctionsTable.photos,
        })
        .from(auctionsTable)
        .where(eq(auctionsTable.id, dto.relistFrom))
        .limit(1);
      if (!source || source.sellerId !== sellerId) {
        throw new BadRequestException('Invalid re-list source auction');
      }
      // Only copy URLs that genuinely belong to the source auction.
      const kept = dto.existingPhotos.filter((u) => source.photos.includes(u));
      try {
        copiedUrls = await Promise.all(kept.map((u) => this.s3.copyObject(u)));
      } catch {
        throw new InternalServerErrorException('Photo copy failed');
      }
    }

    // 1c. Landing funnel handoff: copy the anonymous draft's photo(s) to fresh
    // keys so the new auction owns its own S3 object. The handle is the
    // authorization (same trust boundary as a password-reset token) — no
    // separate ownership check needed, unlike existingPhotos above.
    let draft: typeof funnelDraftsTable.$inferSelect | undefined;
    let draftUrls: string[] = [];
    if (dto.draftHandle) {
      [draft] = await this.db
        .select()
        .from(funnelDraftsTable)
        .where(eq(funnelDraftsTable.id, dto.draftHandle))
        .limit(1);
      if (!draft || draft.expiresAt < new Date()) {
        throw new BadRequestException(
          'This link has expired or already been used — please start again.',
        );
      }
      try {
        draftUrls = await Promise.all(
          draft.photos.map((u) => this.s3.copyObject(u)),
        );
      } catch {
        throw new InternalServerErrorException('Photo copy failed');
      }
    }

    // Copied prior photos first (preserve main-photo order), then new
    // uploads, then the funnel draft's (mutually exclusive with the above in
    // practice — a request carries one photo source or the other).
    const photoUrls = [...copiedUrls, ...uploadedUrls, ...draftUrls];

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

    // 3. Compute endsAt from the selected duration token
    const endsAt = new Date(Date.now() + durationToMs(dto.duration));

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
          expectedPrice: dto.expectedPrice ?? null,
          duration: dto.duration,
          endsAt,
          fulfilmentShip: dto.fulfilment.ship,
          fulfilmentMeetup: dto.fulfilment.meetup,
          photos: photoUrls,
          dealerRadiusMiles: dto.dealerRadiusMiles ?? null,
          sellerLatitude,
          sellerLongitude,
        })
        .returning();

      // Consume the draft now that its photo is safely copied into the new
      // auction's own S3 object — without this, the original object would
      // leak forever (the expiry sweep only catches rows still in the table).
      if (draft) {
        await this.db
          .delete(funnelDraftsTable)
          .where(eq(funnelDraftsTable.id, draft.id));
        this.s3.deleteObjects(draft.photos).catch(() => {});
      }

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

  // Count dealers who would be notified for an auction at the given radius —
  // mirrors the eligibility geometry in findForDealer (seller location vs each
  // dealer's address), inverted to fix the seller and vary the dealer. Powers
  // the live "N dealers within X miles" readout in listing setup.
  async countEligibleDealers(
    sellerId: string,
    radiusMiles: number | null,
  ): Promise<{ count: number; hasLocation: boolean }> {
    // Resolve the seller's postcode → coords, same snapshot used at create time.
    const [seller] = await this.db
      .select({ postalCode: userTable.postalCode })
      .from(userTable)
      .where(eq(userTable.id, sellerId))
      .limit(1);

    let sellerLat: number | null = null;
    let sellerLng: number | null = null;
    if (seller?.postalCode) {
      const coords = await this.postcodes.getPostcodeCoordinates(
        seller.postalCode,
      );
      if (coords) {
        sellerLat = coords.lat;
        sellerLng = coords.lng;
      }
    }

    // Nationwide (no radius) — every active dealer with an address is eligible.
    if (radiusMiles == null) {
      const result = await this.db.execute(sql`
        SELECT COUNT(*)::int AS count
        FROM "user"
        WHERE role = 'dealer'
          AND address_latitude IS NOT NULL
          AND address_longitude IS NOT NULL
          AND suspended_at IS NULL
          AND deleted_at IS NULL`);
      return { count: Number(result.rows[0].count), hasLocation: true };
    }

    // A radius filter needs the seller's coordinates to measure against.
    if (sellerLat == null || sellerLng == null) {
      return { count: 0, hasLocation: false };
    }

    // lng degree length at the seller's latitude — constant for this query
    const lngDegreeMiles =
      Math.abs(Math.cos((sellerLat * Math.PI) / 180)) * 69.0;
    // Precompute box bounds in JS — passing them as single typed params avoids
    // Postgres' "unknown / unknown" error from dividing one bind param by another.
    const minLat = sellerLat - radiusMiles / 69.0;
    const maxLat = sellerLat + radiusMiles / 69.0;
    const minLng = sellerLng - radiusMiles / lngDegreeMiles;
    const maxLng = sellerLng + radiusMiles / lngDegreeMiles;

    const result = await this.db.execute(sql`
      SELECT COUNT(*)::int AS count
      FROM "user"
      WHERE role = 'dealer'
        AND address_latitude IS NOT NULL
        AND address_longitude IS NOT NULL
        AND suspended_at IS NULL
        AND deleted_at IS NULL
        -- Bounding box pre-filter — cheap arithmetic before expensive trig
        AND CAST(address_latitude AS FLOAT) BETWEEN ${minLat} AND ${maxLat}
        AND CAST(address_longitude AS FLOAT) BETWEEN ${minLng} AND ${maxLng}
        -- Exact Haversine — runs only on bounding box survivors
        AND 3959.0 * 2.0 * ASIN(SQRT(
          POWER(SIN(RADIANS(
            (CAST(address_latitude AS FLOAT) - ${sellerLat}) / 2.0
          )), 2) +
          COS(RADIANS(${sellerLat})) *
          COS(RADIANS(CAST(address_latitude AS FLOAT))) *
          POWER(SIN(RADIANS(
            (CAST(address_longitude AS FLOAT) - ${sellerLng}) / 2.0
          )), 2)
        )) <= ${radiusMiles}`);

    return { count: Number(result.rows[0].count), hasLocation: true };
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
      .returning({
        id: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
      });

    if (!updated) return null;

    // Notify every dealer with a live bid that the seller closed the auction.
    // The status='active' guard means this runs once per close (idempotent),
    // and the per-bidder dedupe key guards against any retry.
    try {
      const bidders = await this.db
        .selectDistinct({ dealerId: bidsTable.dealerId })
        .from(bidsTable)
        .where(
          and(eq(bidsTable.auctionId, id), eq(bidsTable.status, 'active')),
        );
      for (const { dealerId } of bidders) {
        await this.notifications.createAndEmit(
          dealerId,
          'auction_closed',
          `An auction you bid on (${updated.brand} ${updated.model}) was closed by the seller.`,
          { auctionId: id, link: dealerBidsLink() },
          `auction_closed:${id}:${dealerId}`,
        );
      }
    } catch (err) {
      console.error('[AuctionsService] auction_closed notify failed:', err);
    }

    return { id: updated.id };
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

  // Terminal auctions the seller can re-list (ended without sale, or closed).
  async findMinePast(sellerId: string) {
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
          inArray(auctionsTable.status, ['ended', 'closed']),
          eq(auctionsTable.audience, 'public'),
        ),
      )
      .groupBy(auctionsTable.id)
      .orderBy(desc(auctionsTable.updatedAt));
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
        expectedPrice: auctionsTable.expectedPrice,
        endsAt: auctionsTable.endsAt,
        createdAt: auctionsTable.createdAt,
        photos: auctionsTable.photos,
        fulfilmentShip: auctionsTable.fulfilmentShip,
        fulfilmentMeetup: auctionsTable.fulfilmentMeetup,
        status: auctionsTable.status,
        myBidAmount: myBidCte.amount,
        ownerName: userTable.name,
        ownerBusinessName: dealerApplicationsTable.businessName,
        ownerApprovedStatus: dealerApplicationsTable.status,
        ownerLocation: userTable.addressFormatted,
      })
      .from(auctionsTable)
      .leftJoin(myBidCte, eq(myBidCte.auctionId, auctionsTable.id))
      // Owner identity for the dealer identity block, dealer-to-dealer listings
      // only. The audience check sits inside the ON clause so a seller's name is
      // never selected at all — blind bidding is enforced in SQL, not after the
      // fact. The application join keys off userTable.id rather than sellerId,
      // so it cannot match once the first join has been gated out.
      .leftJoin(
        userTable,
        and(
          eq(userTable.id, auctionsTable.sellerId),
          eq(auctionsTable.audience, 'dealers'),
        ),
      )
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(eq(auctionsTable.id, id))
      .limit(1);

    if (!row) return null;
    // The raw owner columns are stripped from the response — they only ever
    // feed ownerIdentity, which decides what may be shown.
    const {
      ownerName,
      ownerBusinessName,
      ownerApprovedStatus,
      ownerLocation,
      ...auction
    } = row;
    return {
      ...auction,
      isOwnListing: row.sellerId === dealerId,
      ...ownerIdentity({
        audience: row.audience,
        ownerName,
        ownerBusinessName,
        ownerApprovedStatus,
        ownerLocation,
      }),
    };
  }

  // The discovery row beneath an auction: comparable stock a dealer can act on
  // right now. It draws from inventory rather than from other auctions because
  // inventory is dealer-to-dealer only, so every card can safely name its owner
  // — an auction card could not, since a public auction's seller must stay
  // anonymous.
  //
  // askingPrice is null on purpose. An auction has no asking price, and deriving
  // one from the AI valuation or the seller's non-binding guide would put an
  // invented number in charge of what a dealer sees. Null is a path the rule
  // already takes for unpriced inventory: same brand and model family first,
  // then same brand, and the price-only tier is skipped entirely.
  //
  // No visibility check beyond the inventory rule's own: findOneForDealer serves
  // any auction by id to any dealer, so gating this row alone would tell a
  // dealer nothing the detail page above it has not already told them.
  async findSimilarInventory(auctionId: string, dealerId: string) {
    const [auction] = await this.db
      .select({
        id: auctionsTable.id,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
        createdAt: auctionsTable.createdAt,
      })
      .from(auctionsTable)
      .where(eq(auctionsTable.id, auctionId))
      .limit(1);

    if (!auction) throw new NotFoundException('Auction not found');

    return this.inventory.findSimilarTo(
      { ...auction, askingPrice: null },
      dealerId,
    );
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
        expectedPrice: auctionsTable.expectedPrice,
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
    const endsAt = new Date(Date.now() + durationToMs(dto.duration));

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
          expectedPrice: dto.expectedPrice ?? null,
          duration: dto.duration,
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
        expectedPrice: auctionsTable.expectedPrice,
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
