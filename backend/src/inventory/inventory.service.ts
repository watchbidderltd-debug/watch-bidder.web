import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, gte, inArray, lte, ne, or, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { S3Service } from '../s3/s3.service';
import {
  dealsTable,
  dealerApplicationsTable,
  dealerInventoryFavouritesTable,
  dealerInventoryTable,
  dealerRecentViewsTable,
  userTable,
} from '../database/schema';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from './dto/update-inventory-item.dto';
import {
  recentInterestByItem,
  INTEREST_DEFAULTS,
  type InterestConfig,
} from './listing-interest';
import {
  normaliseBrand,
  priceBand,
  rankSimilar,
  SIMILAR_DEFAULTS,
  type SimilarCandidate,
  type SimilarConfig,
} from './similar-items';

// Owning-dealer identity attached to public-facing item views.
//
// approvedStatus comes from a join already filtered to status = 'approved', so
// it is either 'approved' or null — null meaning the join found no approved
// application. withDealer turns that into the dealerVerified flag. It is
// selected rather than inferred from businessName: an approved dealer may have
// no business name (see auction-utils.spec.ts), and inferring would mark them
// unverified.
const dealerSelect = {
  dealerName: userTable.name,
  businessName: dealerApplicationsTable.businessName,
  approvedStatus: dealerApplicationsTable.status,
  location: userTable.addressFormatted,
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
    private readonly settings: PlatformSettingsService,
  ) {}

  // What another dealer is allowed to see of the marketplace: available stock
  // that is not their own. Shared by every such view so the availability rule
  // cannot drift between them — see the PERF note in search.service.ts, which
  // asks for exactly this rather than copy-pasted predicates.
  private availableFromOtherDealers(viewerId: string) {
    return and(
      eq(dealerInventoryTable.status, 'available'),
      ne(dealerInventoryTable.dealerId, viewerId),
    );
  }

  // Resolve a dealer's public display name (business name, falling back to the
  // account name) and location. Location comes from the user's registered
  // address (the Google Places pick), not the application's stale business_city.
  private withDealer<
    T extends {
      dealerName: string;
      businessName: string | null;
      approvedStatus: string | null;
      location: string | null;
    },
  >(row: T) {
    const { dealerName, businessName, approvedStatus, location, ...rest } = row;
    return {
      ...rest,
      dealerName: businessName || dealerName,
      dealerLocation: location ?? null,
      dealerVerified: approvedStatus !== null,
    };
  }

  // A completed deal is a finalised sale — the item is sold for good, so its
  // status is locked (enforced in update(), surfaced as statusLocked in
  // findOne()). A manually-marked 'sold' with no deal stays editable.
  private async hasCompletedDeal(itemId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: dealsTable.id })
      .from(dealsTable)
      .where(
        and(eq(dealsTable.itemId, itemId), eq(dealsTable.status, 'completed')),
      )
      .limit(1);
    return row != null;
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

  // Platform-wide browse: every other dealer's available stock. Each card
  // carries whether the viewer has already favourited it.
  async browse(viewerId: string) {
    const rows = await this.db
      .select({
        ...itemSelect,
        ...dealerSelect,
        favouritedAt: dealerInventoryFavouritesTable.createdAt,
      })
      .from(dealerInventoryTable)
      .innerJoin(userTable, eq(userTable.id, dealerInventoryTable.dealerId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, dealerInventoryTable.dealerId),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .leftJoin(
        dealerInventoryFavouritesTable,
        and(
          eq(dealerInventoryFavouritesTable.itemId, dealerInventoryTable.id),
          eq(dealerInventoryFavouritesTable.dealerId, viewerId),
        ),
      )
      .where(this.availableFromOtherDealers(viewerId))
      .orderBy(desc(dealerInventoryTable.createdAt));

    // Only the viewer is excluded: browse already filters out their own stock,
    // so no card here can be their own listing.
    const interest = await this.recentInterestForItems(
      rows.map((r) => r.id),
      [viewerId],
    );

    return rows.map(({ favouritedAt, ...r }) => ({
      ...this.withDealer(r),
      favourited: favouritedAt != null,
      recentInterest: interest.get(r.id) ?? null,
    }));
  }

  private async loadSimilarConfig(): Promise<SimilarConfig> {
    const [minResults, priceBandPct] = await Promise.all([
      this.settings.getNumber(
        'similar_items_min_results',
        SIMILAR_DEFAULTS.minResults,
      ),
      this.settings.getNumber(
        'similar_items_price_band',
        SIMILAR_DEFAULTS.priceBandPct,
      ),
    ]);
    return { minResults, priceBandPct };
  }

  // Comparable stock to show beneath an INVENTORY listing, so a dealer who is
  // not interested in this piece has somewhere to go. Resolves the item being
  // viewed and hands it to findSimilarTo, which owns the query.
  async findSimilar(itemId: string, viewerId: string) {
    const [current] = await this.db
      .select({
        id: dealerInventoryTable.id,
        brand: dealerInventoryTable.brand,
        model: dealerInventoryTable.model,
        askingPrice: dealerInventoryTable.askingPrice,
        createdAt: dealerInventoryTable.createdAt,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, itemId))
      .limit(1);

    if (!current) throw new NotFoundException('Item not found');

    return this.findSimilarTo(current, viewerId);
  }

  // The comparable-stock query, split out from findSimilar so an auction can
  // reach it too (AuctionsService.findSimilarInventory). It takes an already
  // resolved candidate rather than an id, which is the whole point: the thing
  // being compared no longer has to be an inventory row.
  //
  // The tiering lives in the pure rule (similar-items.ts); this method only
  // fetches the candidates it needs and dresses the survivors up like browse()
  // rows. Auctions pass askingPrice: null — not a gap, but the same "price on
  // application" path an unpriced inventory item takes, where the rule relaxes
  // to same-brand matches and skips the price-only tier.
  async findSimilarTo(current: SimilarCandidate, viewerId: string) {
    const config = await this.loadSimilarConfig();
    const band = priceBand(current.askingPrice, config.priceBandPct);

    // Tiers 1 and 2 both require the same brand and tier 3 requires the band,
    // so `same brand OR in band` is exactly the union of all three tiers — a
    // real bound, not the whole table. lower(trim(...)) mirrors normaliseBrand
    // so the SQL can never be narrower than the rule it feeds.
    const sameBrand = sql`lower(trim(${dealerInventoryTable.brand})) = ${normaliseBrand(
      current.brand,
    )}`;
    const eligible =
      band == null
        ? sameBrand
        : or(
            sameBrand,
            and(
              gte(dealerInventoryTable.askingPrice, Math.ceil(band.lo)),
              lte(dealerInventoryTable.askingPrice, Math.floor(band.hi)),
            ),
          );

    // No LIMIT on purpose: the predicate above is the bound, and inventory
    // density is low by design. If it ever stops being enough, push the tier
    // assignment into a SQL CASE — do not just cap this query, because a cap
    // applied before ranking drops tier-1 matches in favour of newer tier-3
    // ones, which is the one failure the row must never have.
    const rows = await this.db
      .select({
        ...itemSelect,
        ...dealerSelect,
        favouritedAt: dealerInventoryFavouritesTable.createdAt,
      })
      .from(dealerInventoryTable)
      .innerJoin(userTable, eq(userTable.id, dealerInventoryTable.dealerId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, dealerInventoryTable.dealerId),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .leftJoin(
        dealerInventoryFavouritesTable,
        and(
          eq(dealerInventoryFavouritesTable.itemId, dealerInventoryTable.id),
          eq(dealerInventoryFavouritesTable.dealerId, viewerId),
        ),
      )
      .where(
        and(
          this.availableFromOtherDealers(viewerId),
          // A no-op when the candidate is an auction — an auction id can never
          // match an inventory row — which is exactly what it should be.
          ne(dealerInventoryTable.id, current.id),
          eligible,
        ),
      );

    // Gate first, then count: only the cards that survive the similarity rule
    // are worth an interest lookup.
    const ranked = rankSimilar(current, rows, config);
    const interest = await this.recentInterestForItems(
      ranked.map((r) => r.id),
      [viewerId],
    );

    return ranked.map(({ favouritedAt, ...r }) => ({
      ...this.withDealer(r),
      favourited: favouritedAt != null,
      recentInterest: interest.get(r.id) ?? null,
    }));
  }

  // A single dealer's public storefront: their available stock + identity. Each
  // item carries whether the viewer has already favourited it.
  async findDealerStorefront(dealerId: string, viewerId: string) {
    const [dealer] = await this.db
      .select({
        dealerName: userTable.name,
        businessName: dealerApplicationsTable.businessName,
        approvedStatus: dealerApplicationsTable.status,
        location: userTable.addressFormatted,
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

    const rows = await this.db
      .select({
        ...itemSelect,
        favouritedAt: dealerInventoryFavouritesTable.createdAt,
      })
      .from(dealerInventoryTable)
      .leftJoin(
        dealerInventoryFavouritesTable,
        and(
          eq(dealerInventoryFavouritesTable.itemId, dealerInventoryTable.id),
          eq(dealerInventoryFavouritesTable.dealerId, viewerId),
        ),
      )
      .where(
        and(
          eq(dealerInventoryTable.dealerId, dealerId),
          eq(dealerInventoryTable.status, 'available'),
        ),
      )
      .orderBy(desc(dealerInventoryTable.createdAt));

    // Unlike browse, this grid is not filtered to other dealers — a dealer can
    // open their own storefront. Skipped wholesale in that case: the indicator
    // never appears on your own listings, and excluding just your own activity
    // would still show you other dealers' interest in your stock.
    const interest =
      dealerId === viewerId
        ? new Map<string, number>()
        : await this.recentInterestForItems(
            rows.map((r) => r.id),
            [viewerId, dealerId],
          );

    const items = rows.map(({ favouritedAt, ...r }) => ({
      ...r,
      favourited: favouritedAt != null,
      recentInterest: interest.get(r.id) ?? null,
    }));

    return {
      dealerId,
      dealerName: dealer.businessName || dealer.dealerName,
      dealerLocation: dealer.location ?? null,
      dealerVerified: dealer.approvedStatus !== null,
      items,
    };
  }

  private async loadInterestConfig(): Promise<InterestConfig> {
    const [windowDays, minDealers] = await Promise.all([
      this.settings.getNumber(
        'listing_interest_window_days',
        INTEREST_DEFAULTS.windowDays,
      ),
      this.settings.getNumber(
        'listing_interest_min_dealers',
        INTEREST_DEFAULTS.minDealers,
      ),
    ]);
    return { windowDays, minDealers };
  }

  // Distinct other dealers showing recent interest, for a whole page of items
  // at once. Two queries regardless of how many cards are on screen — the grids
  // call this with every id they just fetched, so cost is per request, not per
  // card.
  //
  // Both queries return dealer ids rather than counts because the union has to
  // happen before the counting: a dealer who saved an item almost certainly
  // viewed it first, so adding two counts would count them twice. The ids stay
  // in this process — only the numbers the rule allows ever reach the caller,
  // and items below the threshold are simply absent from the map.
  private async recentInterestForItems(
    itemIds: string[],
    exclude: string[],
  ): Promise<Map<string, number>> {
    if (itemIds.length === 0) return new Map();

    const config = await this.loadInterestConfig();
    const since = new Date(
      Date.now() - config.windowDays * 24 * 60 * 60 * 1000,
    );

    const [viewRows, saveRows] = await Promise.all([
      this.db
        .select({
          itemId: dealerRecentViewsTable.itemId,
          dealerId: dealerRecentViewsTable.dealerId,
        })
        .from(dealerRecentViewsTable)
        .where(
          and(
            eq(dealerRecentViewsTable.itemType, 'inventory'),
            inArray(dealerRecentViewsTable.itemId, itemIds),
            gte(dealerRecentViewsTable.viewedAt, since),
          ),
        ),
      this.db
        .select({
          itemId: dealerInventoryFavouritesTable.itemId,
          dealerId: dealerInventoryFavouritesTable.dealerId,
        })
        .from(dealerInventoryFavouritesTable)
        .where(
          and(
            inArray(dealerInventoryFavouritesTable.itemId, itemIds),
            gte(dealerInventoryFavouritesTable.createdAt, since),
          ),
        ),
    ]);

    return recentInterestByItem(viewRows, saveRows, exclude, config);
  }

  // The detail page's single-item case, expressed through the batch path so
  // there is one query shape and one rule to keep correct.
  private async recentInterestFor(
    itemId: string,
    viewerId: string,
    ownerId: string,
  ): Promise<number | null> {
    const counts = await this.recentInterestForItems(
      [itemId],
      [viewerId, ownerId],
    );
    return counts.get(itemId) ?? null;
  }

  // Item detail. Owner sees any status. Other dealers see reserved and sold
  // items too — those are market facts, and the listing renders with its
  // actions disabled or absent. Hidden is different: the owner deliberately
  // took it off the market, so it stays a minimal marker even to someone
  // holding the URL.
  async findOne(id: string, viewerId: string) {
    const [row] = await this.db
      .select({
        ...itemSelect,
        ...dealerSelect,
        favouritedAt: dealerInventoryFavouritesTable.createdAt,
      })
      .from(dealerInventoryTable)
      .innerJoin(userTable, eq(userTable.id, dealerInventoryTable.dealerId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, dealerInventoryTable.dealerId),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .leftJoin(
        dealerInventoryFavouritesTable,
        and(
          eq(dealerInventoryFavouritesTable.itemId, dealerInventoryTable.id),
          eq(dealerInventoryFavouritesTable.dealerId, viewerId),
        ),
      )
      .where(eq(dealerInventoryTable.id, id))
      .limit(1);

    if (!row) throw new NotFoundException('Inventory item not found');

    const { favouritedAt, ...item } = row;
    const isOwner = item.dealerId === viewerId;
    if (!isOwner && item.status === 'hidden') {
      return { id: item.id, unavailable: true as const, status: item.status };
    }

    // Tell the owner's edit UI when status is frozen by a completed deal, so it
    // can disable the status controls instead of failing on save.
    const statusLocked =
      isOwner && item.status === 'sold'
        ? await this.hasCompletedDeal(item.id)
        : false;

    // Never computed for the owner — a dealer does not get an urgency nudge
    // about their own stock — and never for an item that cannot be bought,
    // where the nudge would just be noise. Owner-only work (statusLocked above)
    // and viewer-only work are mutually exclusive, so no request pays for both.
    const interest =
      !isOwner && item.status === 'available'
        ? await this.recentInterestFor(item.id, viewerId, item.dealerId)
        : null;

    return {
      ...this.withDealer(item),
      isOwner,
      favourited: favouritedAt != null,
      statusLocked,
      recentInterest: interest,
    };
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

    // Once an item is sold through a completed deal the sale is final — its
    // status is frozen at 'sold'. Other fields stay editable, and a manually
    // marked 'sold' (no deal) can still be reverted.
    if (
      dto.status !== undefined &&
      dto.status !== 'sold' &&
      (await this.hasCompletedDeal(id))
    ) {
      throw new ForbiddenException(
        'This item was sold through a completed deal and its status can no longer change.',
      );
    }

    // Resolve the new photo set when photos are being edited. A request that
    // touches no photo fields leaves the existing array untouched.
    let photos: string[] | undefined;
    let removedUrls: string[] = [];
    const photosTouched = dto.existingPhotos !== undefined || files.length > 0;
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
    else if (dto.askingPrice !== undefined)
      updates.askingPrice = dto.askingPrice;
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
        status: dealerInventoryTable.status,
        photos: dealerInventoryTable.photos,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, id))
      .limit(1);

    if (!item) throw new NotFoundException('Inventory item not found');
    if (item.dealerId !== dealerId) {
      throw new ForbiddenException('Not your inventory item');
    }
    // A reserved item has an accepted deal in flight — deleting it would strip
    // the deal/dispute of its linked item. Resolve the deal first.
    if (item.status === 'reserved') {
      throw new BadRequestException(
        'Cannot delete a reserved item — resolve its deal first',
      );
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

  // ─── Favourites (wishlist) ────────────────────────────────────────────────

  // Save another dealer's item to the viewer's wishlist. Idempotent. Reserved
  // items can still be saved — a cancelled deal returns the item to available,
  // so watching one is exactly what the wishlist is for. Sold and hidden items
  // are never coming back, so there is nothing to wait for.
  async addFavourite(itemId: string, dealerId: string) {
    const [item] = await this.db
      .select({
        dealerId: dealerInventoryTable.dealerId,
        status: dealerInventoryTable.status,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, itemId))
      .limit(1);

    if (!item) throw new NotFoundException('Inventory item not found');
    if (item.dealerId === dealerId) {
      throw new ForbiddenException('Cannot favourite your own item');
    }
    if (item.status !== 'available' && item.status !== 'reserved') {
      throw new BadRequestException('Item is not available');
    }

    await this.db
      .insert(dealerInventoryFavouritesTable)
      .values({ dealerId, itemId })
      .onConflictDoNothing();

    return { favourited: true };
  }

  async removeFavourite(itemId: string, dealerId: string) {
    await this.db
      .delete(dealerInventoryFavouritesTable)
      .where(
        and(
          eq(dealerInventoryFavouritesTable.itemId, itemId),
          eq(dealerInventoryFavouritesTable.dealerId, dealerId),
        ),
      );

    return { favourited: false };
  }

  // The viewer's wishlist: every saved item with live owner identity, asking
  // price and availability. Sold/reserved/hidden items stay in the list and are
  // flagged via `available` rather than silently dropped. (A fully-deleted item
  // cascades out — there is no longer anything to show.)
  async findFavourites(dealerId: string) {
    const rows = await this.db
      .select({
        ...itemSelect,
        ...dealerSelect,
        favouritedAt: dealerInventoryFavouritesTable.createdAt,
      })
      .from(dealerInventoryFavouritesTable)
      .innerJoin(
        dealerInventoryTable,
        eq(dealerInventoryTable.id, dealerInventoryFavouritesTable.itemId),
      )
      .innerJoin(userTable, eq(userTable.id, dealerInventoryTable.dealerId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, dealerInventoryTable.dealerId),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(eq(dealerInventoryFavouritesTable.dealerId, dealerId))
      .orderBy(desc(dealerInventoryFavouritesTable.createdAt));

    return rows.map(({ favouritedAt, ...r }) => ({
      ...this.withDealer(r),
      favourited: true as const,
      available: r.status === 'available',
      favouritedAt,
    }));
  }
}
