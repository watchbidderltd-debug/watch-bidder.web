import { randomUUID } from 'crypto';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, lt, ne } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { StripeService } from '../stripe/stripe.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  auctionsTable,
  bidsTable,
  transactionsTable,
  userTable,
} from '../database/schema';
import { calcNet, emitTransactionEvent } from './auction-utils';
import {
  auctionOwnerLink,
  dealerBidsLink,
  formatGbp,
} from './notification-helpers';

@Injectable()
export class BidsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private stripe: StripeService,
    private settings: PlatformSettingsService,
    private notifications: NotificationsService,
  ) {}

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
    const dealerFeeRate = await this.settings.getNumber(
      'dealer_fee_rate',
      0.02,
    );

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
            : calcNet(row.amount, dealerFeeRate),
        status: row.status,
        createdAt: row.createdAt,
        transactionId: row.transactionId,
        distanceMiles,
      };
    });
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
        brand: auctionsTable.brand,
        model: auctionsTable.model,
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

    // Capture the dealer's prior active bid (if any) so we can word the
    // notification as a change rather than a new bid.
    const [prior] = await this.db
      .select({ amount: bidsTable.amount, status: bidsTable.status })
      .from(bidsTable)
      .where(
        and(
          eq(bidsTable.auctionId, auctionId),
          eq(bidsTable.dealerId, dealerId),
        ),
      )
      .limit(1);

    // Upsert: one bid per dealer per auction
    const [bid] = await this.db
      .insert(bidsTable)
      .values({ auctionId, dealerId, amount })
      .onConflictDoUpdate({
        target: [bidsTable.auctionId, bidsTable.dealerId],
        set: { amount, status: 'active', cancellationReason: null },
      })
      .returning({ id: bidsTable.id, amount: bidsTable.amount });

    // Notify the auction owner. Bids can be raised, so each place fires anew
    // (no dedupe key). Self-bidding is already blocked above. Amount shown is
    // seller-facing: gross on dealer-to-dealer (no fee), net of the dealer fee
    // on public auctions — matching getBids().
    try {
      const dealerFeeRate = await this.settings.getNumber(
        'dealer_fee_rate',
        0.02,
      );
      const display = (gross: number) =>
        auction.audience === 'dealers'
          ? gross
          : calcNet(gross, dealerFeeRate);

      const isRaise = prior?.status === 'active' && prior.amount !== bid.amount;
      // No-op re-submit of the same active amount: nothing worth notifying.
      if (!(prior?.status === 'active' && prior.amount === bid.amount)) {
        const message = isRaise
          ? `Bid on your ${auction.brand} ${auction.model} changed from ${formatGbp(display(prior.amount))} to ${formatGbp(display(bid.amount))}.`
          : `New bid of ${formatGbp(display(bid.amount))} on your ${auction.brand} ${auction.model}.`;
        await this.notifications.createAndEmit(
          auction.sellerId,
          'bid_received',
          message,
          { auctionId, bidId: bid.id, link: auctionOwnerLink(auction) },
        );
      }
    } catch (err) {
      console.error('[BidsService] bid_received notify failed:', err);
    }

    return bid;
  }

  async acceptBid(auctionId: string, bidId: string, sellerId: string) {
    const [auction] = await this.db
      .select({
        id: auctionsTable.id,
        status: auctionsTable.status,
        audience: auctionsTable.audience,
        brand: auctionsTable.brand,
        model: auctionsTable.model,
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

    // Decline all other bids (capture the losers for notifications)
    const losers = await this.db
      .update(bidsTable)
      .set({ status: 'declined' })
      .where(and(eq(bidsTable.auctionId, auctionId), ne(bidsTable.id, bidId)))
      .returning({ dealerId: bidsTable.dealerId });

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

    await emitTransactionEvent(
      this.db,
      transactionId,
      'system',
      'deal_agreed',
      'Deal agreed between both parties',
    );

    // Notify the winning dealer and every other bidder. Dedupe keys make these
    // safe if the accept path is ever retried.
    try {
      await this.notifications.createAndEmit(
        accepted.dealerId,
        'bid_accepted',
        `Your bid on ${auction.brand} ${auction.model} was accepted. The transaction is open.`,
        { transactionId, link: `/dealer/transactions/${transactionId}` },
        `bid_accepted:${transactionId}`,
      );

      const lostDealerIds = new Set(
        losers.map((l) => l.dealerId).filter((id) => id !== accepted.dealerId),
      );
      for (const dealerId of lostDealerIds) {
        await this.notifications.createAndEmit(
          dealerId,
          'bid_lost',
          `The auction for ${auction.brand} ${auction.model} closed — your bid wasn't selected.`,
          { auctionId, link: dealerBidsLink() },
          `bid_lost:${auctionId}:${dealerId}`,
        );
      }
    } catch (err) {
      console.error('[BidsService] bid accept/lost notify failed:', err);
    }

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
}
