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
  or,
  sql,
} from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { PostcodesService } from '../postcodes/postcodes.service';
import { auctionsTable, bidsTable, userTable } from '../database/schema';
import { CreateAuctionDto } from './dto/create-auction.dto';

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

    if (dto.dealerRadiusMiles != null) {
      if (!seller?.postalCode) {
        throw new BadRequestException(
          'A valid postcode is required to set a dealer radius.',
        );
      }
      const coords = await this.postcodes.getPostcodeCoordinates(
        seller.postalCode,
      );
      if (!coords) {
        throw new BadRequestException(
          `Postcode ${seller.postalCode} is unknown or terminated — ` +
            'update your postcode before setting a radius filter.',
        );
      }
      sellerLatitude = String(coords.lat);
      sellerLongitude = String(coords.lng);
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
      .set({ status: 'closed' })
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
      .set({ status: 'ended' })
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
      })
      .from(auctionsTable)
      .where(
        and(
          eq(auctionsTable.sellerId, sellerId),
          eq(auctionsTable.status, 'active'),
        ),
      )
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

    const rows = await this.db
      .select({
        id: bidsTable.id,
        amount: bidsTable.amount,
        status: bidsTable.status,
        createdAt: bidsTable.createdAt,
        dealerLat: userTable.addressLatitude,
        dealerLng: userTable.addressLongitude,
      })
      .from(bidsTable)
      .innerJoin(userTable, eq(bidsTable.dealerId, userTable.id))
      .where(eq(bidsTable.auctionId, auctionId))
      .orderBy(desc(bidsTable.amount));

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
        distanceMiles,
      };
    });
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

    return this.db
      .select()
      .from(auctionsTable)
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
      );
  }
}
