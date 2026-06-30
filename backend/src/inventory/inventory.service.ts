import {
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, ne } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import {
  dealerApplicationsTable,
  dealerInventoryTable,
  userTable,
} from '../database/schema';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from './dto/update-inventory-item.dto';

// Owning-dealer identity attached to public-facing item views.
const dealerSelect = {
  dealerName: userTable.name,
  businessName: dealerApplicationsTable.businessName,
  businessCity: dealerApplicationsTable.businessCity,
};

const itemSelect = {
  id: dealerInventoryTable.id,
  dealerId: dealerInventoryTable.dealerId,
  brand: dealerInventoryTable.brand,
  model: dealerInventoryTable.model,
  reference: dealerInventoryTable.reference,
  serial: dealerInventoryTable.serial,
  year: dealerInventoryTable.year,
  condition: dealerInventoryTable.condition,
  hasBox: dealerInventoryTable.hasBox,
  hasPapers: dealerInventoryTable.hasPapers,
  description: dealerInventoryTable.description,
  askingPrice: dealerInventoryTable.askingPrice,
  photos: dealerInventoryTable.photos,
  status: dealerInventoryTable.status,
  createdAt: dealerInventoryTable.createdAt,
  updatedAt: dealerInventoryTable.updatedAt,
};

@Injectable()
export class InventoryService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
  ) {}

  // Resolve a dealer's public display name + city from their approved
  // application, falling back to the account name.
  private withDealer<T extends { dealerName: string; businessName: string | null; businessCity: string | null }>(
    row: T,
  ) {
    const { dealerName, businessName, businessCity, ...rest } = row;
    return {
      ...rest,
      dealerName: businessName || dealerName,
      dealerCity: businessCity ?? null,
    };
  }

  async create(
    dto: CreateInventoryItemDto,
    files: Express.Multer.File[],
    dealerId: string,
  ) {
    let photoUrls: string[];
    try {
      photoUrls = await Promise.all(files.map((f) => this.s3.upload(f)));
    } catch {
      throw new InternalServerErrorException('Photo upload failed');
    }

    try {
      const [item] = await this.db
        .insert(dealerInventoryTable)
        .values({
          dealerId,
          brand: dto.brand,
          model: dto.model,
          reference: dto.reference ?? '',
          serial: dto.serial ?? '',
          year: dto.year ?? '',
          condition: dto.condition,
          hasBox: dto.accessories.box,
          hasPapers: dto.accessories.papers,
          description: dto.description ?? '',
          askingPrice: dto.askingPrice ?? null,
          photos: photoUrls,
          status: dto.status ?? 'available',
        })
        .returning({ id: dealerInventoryTable.id });

      return { id: item.id };
    } catch (err) {
      console.error(
        '[InventoryService] DB insert failed, orphaned S3 keys:',
        photoUrls,
        err,
      );
      throw new InternalServerErrorException('Failed to save inventory item');
    }
  }

  // All of a dealer's own items, every status, newest first.
  findMine(dealerId: string) {
    return this.db
      .select(itemSelect)
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.dealerId, dealerId))
      .orderBy(desc(dealerInventoryTable.createdAt));
  }

  // Platform-wide browse: every other dealer's available stock.
  async browse(viewerId: string) {
    const rows = await this.db
      .select({ ...itemSelect, ...dealerSelect })
      .from(dealerInventoryTable)
      .innerJoin(userTable, eq(userTable.id, dealerInventoryTable.dealerId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, dealerInventoryTable.dealerId),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(
        and(
          eq(dealerInventoryTable.status, 'available'),
          ne(dealerInventoryTable.dealerId, viewerId),
        ),
      )
      .orderBy(desc(dealerInventoryTable.createdAt));

    return rows.map((r) => this.withDealer(r));
  }

  // A single dealer's public storefront: their available stock + identity.
  async findDealerStorefront(dealerId: string) {
    const [dealer] = await this.db
      .select({
        dealerName: userTable.name,
        businessName: dealerApplicationsTable.businessName,
        businessCity: dealerApplicationsTable.businessCity,
      })
      .from(userTable)
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(eq(userTable.id, dealerId))
      .limit(1);

    if (!dealer) throw new NotFoundException('Dealer not found');

    const items = await this.db
      .select(itemSelect)
      .from(dealerInventoryTable)
      .where(
        and(
          eq(dealerInventoryTable.dealerId, dealerId),
          eq(dealerInventoryTable.status, 'available'),
        ),
      )
      .orderBy(desc(dealerInventoryTable.createdAt));

    return {
      dealerId,
      dealerName: dealer.businessName || dealer.dealerName,
      dealerCity: dealer.businessCity ?? null,
      items,
    };
  }

  // Item detail. Owner sees any status; other dealers see it only while
  // available — otherwise a minimal unavailable marker for the sold/hidden UI.
  async findOne(id: string, viewerId: string) {
    const [row] = await this.db
      .select({ ...itemSelect, ...dealerSelect })
      .from(dealerInventoryTable)
      .innerJoin(userTable, eq(userTable.id, dealerInventoryTable.dealerId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, dealerInventoryTable.dealerId),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(eq(dealerInventoryTable.id, id))
      .limit(1);

    if (!row) throw new NotFoundException('Inventory item not found');

    const isOwner = row.dealerId === viewerId;
    if (!isOwner && row.status !== 'available') {
      return { id: row.id, unavailable: true as const, status: row.status };
    }

    return { ...this.withDealer(row), isOwner };
  }

  async update(
    id: string,
    dto: UpdateInventoryItemDto,
    files: Express.Multer.File[],
    dealerId: string,
  ) {
    const [item] = await this.db
      .select({
        dealerId: dealerInventoryTable.dealerId,
        photos: dealerInventoryTable.photos,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, id))
      .limit(1);

    if (!item) throw new NotFoundException('Inventory item not found');
    if (item.dealerId !== dealerId) {
      throw new ForbiddenException('Not your inventory item');
    }

    // Resolve the new photo set when photos are being edited. A request that
    // touches no photo fields leaves the existing array untouched.
    let photos: string[] | undefined;
    let removedUrls: string[] = [];
    const photosTouched =
      dto.existingPhotos !== undefined || files.length > 0;
    if (photosTouched) {
      const kept = (dto.existingPhotos ?? []).filter((u) =>
        item.photos.includes(u),
      );
      let uploaded: string[] = [];
      if (files.length > 0) {
        try {
          uploaded = await Promise.all(files.map((f) => this.s3.upload(f)));
        } catch {
          throw new InternalServerErrorException('Photo upload failed');
        }
      }
      photos = [...kept, ...uploaded];
      removedUrls = item.photos.filter((u) => !kept.includes(u));
    }

    const updates: Partial<typeof dealerInventoryTable.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (dto.brand !== undefined) updates.brand = dto.brand;
    if (dto.model !== undefined) updates.model = dto.model;
    if (dto.reference !== undefined) updates.reference = dto.reference;
    if (dto.serial !== undefined) updates.serial = dto.serial;
    if (dto.year !== undefined) updates.year = dto.year;
    if (dto.condition !== undefined) updates.condition = dto.condition;
    if (dto.accessories !== undefined) {
      updates.hasBox = dto.accessories.box;
      updates.hasPapers = dto.accessories.papers;
    }
    if (dto.description !== undefined) updates.description = dto.description;
    if (dto.clearAskingPrice) updates.askingPrice = null;
    else if (dto.askingPrice !== undefined) updates.askingPrice = dto.askingPrice;
    if (dto.status !== undefined) updates.status = dto.status;
    if (photos !== undefined) updates.photos = photos;

    await this.db
      .update(dealerInventoryTable)
      .set(updates)
      .where(eq(dealerInventoryTable.id, id));

    if (removedUrls.length > 0) {
      try {
        await this.s3.deleteObjects(removedUrls);
      } catch (err) {
        // Row is already updated; a failed S3 cleanup only orphans objects.
        console.error('[InventoryService] photo cleanup failed:', err);
      }
    }

    return { id };
  }

  async remove(id: string, dealerId: string) {
    const [item] = await this.db
      .select({
        dealerId: dealerInventoryTable.dealerId,
        photos: dealerInventoryTable.photos,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, id))
      .limit(1);

    if (!item) throw new NotFoundException('Inventory item not found');
    if (item.dealerId !== dealerId) {
      throw new ForbiddenException('Not your inventory item');
    }

    await this.db
      .delete(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, id));

    if (item.photos.length > 0) {
      try {
        await this.s3.deleteObjects(item.photos);
      } catch (err) {
        console.error('[InventoryService] photo cleanup failed:', err);
      }
    }

    return { id };
  }
}
