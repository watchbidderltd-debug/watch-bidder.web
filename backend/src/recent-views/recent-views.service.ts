import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, ne, notInArray } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  auctionsTable,
  dealerInventoryTable,
  dealerRecentViewsTable,
} from '../database/schema';

export type RecentViewItemType = 'auction' | 'inventory';

export interface RecentViewCard {
  kind: RecentViewItemType;
  id: string;
  brand: string;
  model: string;
  reference: string;
  photos: string[];
  status: string;
  endsAt: string | null;
  askingPrice: number | null;
  viewedAt: Date;
}

// The dashboard row shows a small number of items; over-fetch the raw history a
// little so own/deleted items filtered out on hydration don't starve the row.
const READ_CAP = 50;

// Cap stored history per dealer so the table can't grow unbounded as a dealer
// views ever more distinct items. Pruned on every write; no point keeping more
// than a read would ever look at.
const KEEP_PER_DEALER = READ_CAP;

// Composite key for the hydrated-card map — item ids are only unique within a
// type, so the type has to be part of the key.
export const viewKey = (itemType: string, itemId: string) =>
  `${itemType}:${itemId}`;

// Assemble the final row from the (already most-recent-first) history and the
// map of items that survived hydration. Preserves history order, drops entries
// whose item didn't hydrate (own/deleted), and trims to `limit`. Pure so the
// ordering/drop/trim intent can be tested without a database.
export function mergeRecentViews(
  history: { itemType: string; itemId: string; viewedAt: Date }[],
  hydrated: Map<string, Omit<RecentViewCard, 'viewedAt'>>,
  limit: number,
): RecentViewCard[] {
  const cards: RecentViewCard[] = [];
  for (const h of history) {
    const card = hydrated.get(viewKey(h.itemType, h.itemId));
    if (card) cards.push({ ...card, viewedAt: h.viewedAt });
    if (cards.length >= limit) break;
  }
  return cards;
}

@Injectable()
export class RecentViewsService {
  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  // Record (or refresh) a dealer's view of an item. The unique key on
  // (dealerId, itemType, itemId) turns a re-view into an upsert that bumps
  // `viewedAt`, so the item jumps to the front of the row without duplicating.
  async recordView(
    dealerId: string,
    itemType: string,
    itemId: string,
  ): Promise<{ ok: true }> {
    if (itemType !== 'auction' && itemType !== 'inventory') {
      throw new BadRequestException(
        'itemType must be "auction" or "inventory"',
      );
    }
    if (!itemId) {
      throw new BadRequestException('itemId is required');
    }
    await this.db
      .insert(dealerRecentViewsTable)
      .values({ dealerId, itemType, itemId })
      .onConflictDoUpdate({
        target: [
          dealerRecentViewsTable.dealerId,
          dealerRecentViewsTable.itemType,
          dealerRecentViewsTable.itemId,
        ],
        set: { viewedAt: new Date() },
      });

    // Prune this dealer's history to the newest KEEP_PER_DEALER rows so the
    // table stays bounded. Single correlated-subquery DELETE — atomic and safe
    // to run concurrently across backend instances.
    const keep = this.db
      .select({ id: dealerRecentViewsTable.id })
      .from(dealerRecentViewsTable)
      .where(eq(dealerRecentViewsTable.dealerId, dealerId))
      .orderBy(desc(dealerRecentViewsTable.viewedAt))
      .limit(KEEP_PER_DEALER);
    await this.db
      .delete(dealerRecentViewsTable)
      .where(
        and(
          eq(dealerRecentViewsTable.dealerId, dealerId),
          notInArray(dealerRecentViewsTable.id, keep),
        ),
      );
    return { ok: true };
  }

  // Most-recent-first, deduplicated history of OTHER dealers' items the dealer
  // opened. Own items and hard-deleted items are dropped by the hydration
  // joins; current status (ended/sold/unavailable) comes straight off the live
  // row so cards always reflect reality.
  async getRecentViews(
    dealerId: string,
    limit = 12,
  ): Promise<RecentViewCard[]> {
    const history = await this.db
      .select({
        itemType: dealerRecentViewsTable.itemType,
        itemId: dealerRecentViewsTable.itemId,
        viewedAt: dealerRecentViewsTable.viewedAt,
      })
      .from(dealerRecentViewsTable)
      .where(eq(dealerRecentViewsTable.dealerId, dealerId))
      .orderBy(desc(dealerRecentViewsTable.viewedAt))
      .limit(READ_CAP);

    if (history.length === 0) return [];

    const auctionIds = history
      .filter((h) => h.itemType === 'auction')
      .map((h) => h.itemId);
    const inventoryIds = history
      .filter((h) => h.itemType === 'inventory')
      .map((h) => h.itemId);

    const hydrated = new Map<string, Omit<RecentViewCard, 'viewedAt'>>();
    if (auctionIds.length > 0) {
      const rows = await this.db
        .select({
          id: auctionsTable.id,
          brand: auctionsTable.brand,
          model: auctionsTable.model,
          reference: auctionsTable.reference,
          photos: auctionsTable.photos,
          status: auctionsTable.status,
          endsAt: auctionsTable.endsAt,
        })
        .from(auctionsTable)
        .where(
          and(
            inArray(auctionsTable.id, auctionIds),
            ne(auctionsTable.sellerId, dealerId),
          ),
        );
      for (const r of rows) {
        hydrated.set(viewKey('auction', r.id), {
          kind: 'auction',
          id: r.id,
          brand: r.brand,
          model: r.model,
          reference: r.reference,
          photos: r.photos,
          status: r.status,
          endsAt: r.endsAt.toISOString(),
          askingPrice: null,
        });
      }
    }

    if (inventoryIds.length > 0) {
      const rows = await this.db
        .select({
          id: dealerInventoryTable.id,
          brand: dealerInventoryTable.brand,
          model: dealerInventoryTable.model,
          reference: dealerInventoryTable.reference,
          photos: dealerInventoryTable.photos,
          status: dealerInventoryTable.status,
          askingPrice: dealerInventoryTable.askingPrice,
        })
        .from(dealerInventoryTable)
        .where(
          and(
            inArray(dealerInventoryTable.id, inventoryIds),
            ne(dealerInventoryTable.dealerId, dealerId),
          ),
        );
      for (const r of rows) {
        hydrated.set(viewKey('inventory', r.id), {
          kind: 'inventory',
          id: r.id,
          brand: r.brand,
          model: r.model,
          reference: r.reference,
          photos: r.photos,
          status: r.status,
          endsAt: null,
          askingPrice: r.askingPrice,
        });
      }
    }

    return mergeRecentViews(history, hydrated, limit);
  }
}
