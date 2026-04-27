import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { userTable, sessionTable, auctionsTable } from '../database/schema';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { S3Service } from '../s3/s3.service';

@Injectable()
export class UsersService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
  ) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const lat = dto.addressLatitude ? Number(dto.addressLatitude) : null;
    const lng = dto.addressLongitude ? Number(dto.addressLongitude) : null;

    const [updated] = await this.db
      .update(userTable)
      .set({
        name: dto.name,
        phone: dto.phone ?? null,
        postalCode: dto.postalCode ?? null,
        postalArea: dto.postalArea ?? null,
        addressFormatted: dto.addressFormatted ?? null,
        addressPlaceId: dto.addressPlaceId ?? null,
        addressLatitude: Number.isFinite(lat as number) ? String(lat) : null,
        addressLongitude: Number.isFinite(lng as number) ? String(lng) : null,
      })
      .where(eq(userTable.id, userId))
      .returning();

    return updated;
  }

  async deleteAccount(userId: string): Promise<void> {
    // 1. Fetch all auctions to get photo URLs
    const auctions = await this.db
      .select({ photos: auctionsTable.photos })
      .from(auctionsTable)
      .where(eq(auctionsTable.sellerId, userId));

    const allPhotos = auctions.flatMap((a) => a.photos as string[]);

    // 2. Delete photos from S3
    await this.s3.deleteObjects(allPhotos);

    // 3. Delete auctions
    await this.db.delete(auctionsTable).where(eq(auctionsTable.sellerId, userId));

    // 4. Delete sessions
    await this.db.delete(sessionTable).where(eq(sessionTable.userId, userId));

    // 5. Delete user
    await this.db.delete(userTable).where(eq(userTable.id, userId));
  }
}
