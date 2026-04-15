import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { auctionsTable } from '../database/schema';
import { CreateAuctionDto } from './dto/create-auction.dto';

@Injectable()
export class AuctionsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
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
      // S3Service already logged + threw InternalServerErrorException
      throw new InternalServerErrorException('Photo upload failed');
    }

    // 2. Compute endsAt from duration string or customDays
    const durationDays =
      dto.duration === 'custom' ? dto.customDays : parseInt(dto.duration); // "3d" → 3
    const endsAt = new Date();
    endsAt.setDate(endsAt.getDate() + durationDays);

    // 3. Insert auction row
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
        })
        .returning();

      return { id: auction.id, status: auction.status, endsAt: auction.endsAt };
    } catch (err) {
      // S3 objects are orphaned if DB insert fails — log keys for manual cleanup.
      // TODO: add S3 cleanup job or lifecycle policy for production.
      console.error(
        '[AuctionsService] DB insert failed, orphaned S3 keys:',
        photoUrls,
        err,
      );
      throw new InternalServerErrorException('Failed to save auction');
    }
  }
}
