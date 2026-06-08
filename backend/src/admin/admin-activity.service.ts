import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { AdminUsersService } from './admin-users.service';

type LinkKind = 'auction' | 'transaction' | 'dispute' | 'bid';

export type ActivityEntry = {
  type:
    | 'sign_in'
    | 'listing_created'
    | 'bid_received'
    | 'bid_placed'
    | 'auction_won'
    | 'transaction'
    | 'dispute';
  // pg returns timestamps as ISO strings from raw db.execute()
  timestamp: string | Date;
  summary: string;
  link?: { kind: LinkKind; id: string };
};

// Per-source cap so a prolific account can't return an unbounded timeline.
const SOURCE_LIMIT = 100;
const TIMELINE_LIMIT = 200;

function gbp(amount: number): string {
  return `£${Number(amount).toLocaleString('en-GB')}`;
}

function humanize(status: string): string {
  return status.replace(/_/g, ' ');
}

@Injectable()
export class AdminActivityService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private users: AdminUsersService,
  ) {}

  async getSellerActivity(userId: string): Promise<ActivityEntry[]> {
    // Validates existence + role; throws NotFound if not a seller.
    await this.users.getSellerById(userId);

    const [signIns, listings, bids, transactions, disputes] = await Promise.all(
      [
        this.signIns(userId),
        this.db.execute(
          sql`SELECT id, brand, model, created_at AS ts
              FROM auctions
              WHERE seller_id = ${userId}
              ORDER BY created_at DESC
              LIMIT ${SOURCE_LIMIT}`,
        ),
        this.db.execute(
          sql`SELECT b.id, b.amount, b.created_at AS ts, a.brand, a.model
              FROM bids b
              JOIN auctions a ON b.auction_id = a.id
              WHERE a.seller_id = ${userId}
              ORDER BY b.created_at DESC
              LIMIT ${SOURCE_LIMIT}`,
        ),
        this.transactionsFor('seller', userId),
        this.disputesFor('seller', userId),
      ],
    );

    const entries: ActivityEntry[] = [
      ...signIns,
      ...(listings.rows as ListingRow[]).map((r) => ({
        type: 'listing_created' as const,
        timestamp: r.ts,
        summary: `Listed ${r.brand} ${r.model}`,
        link: { kind: 'auction' as const, id: r.id },
      })),
      ...(bids.rows as BidRow[]).map((r) => ({
        type: 'bid_received' as const,
        timestamp: r.ts,
        summary: `Received bid of ${gbp(r.amount)} on ${r.brand} ${r.model}`,
        link: { kind: 'bid' as const, id: r.id },
      })),
      ...transactions,
      ...disputes,
    ];

    return this.merge(entries);
  }

  async getDealerActivity(
    dealerApplicationId: string,
  ): Promise<ActivityEntry[]> {
    // Dealer routes carry the application id; activity is keyed by user id.
    const dealer = await this.users.getDealer(dealerApplicationId);
    const userId = dealer.userId;

    const [signIns, listings, bids, wonAuctions, transactions, disputes] =
      await Promise.all([
        this.signIns(userId),
        // Dealers can list dealer-to-dealer auctions (audience='dealers').
        this.db.execute(
          sql`SELECT id, brand, model, created_at AS ts
              FROM auctions
              WHERE seller_id = ${userId}
              ORDER BY created_at DESC
              LIMIT ${SOURCE_LIMIT}`,
        ),
        this.db.execute(
          sql`SELECT b.id, b.amount, b.created_at AS ts, a.brand, a.model
              FROM bids b
              JOIN auctions a ON b.auction_id = a.id
              WHERE b.dealer_id = ${userId}
              ORDER BY b.created_at DESC
              LIMIT ${SOURCE_LIMIT}`,
        ),
        this.db.execute(
          sql`SELECT t.auction_id AS "auctionId", t.amount,
                     t.created_at AS ts, a.brand, a.model
              FROM transactions t
              JOIN auctions a ON t.auction_id = a.id
              WHERE t.dealer_id = ${userId}
              ORDER BY t.created_at DESC
              LIMIT ${SOURCE_LIMIT}`,
        ),
        this.transactionsFor('dealer', userId),
        this.disputesFor('dealer', userId),
      ]);

    const entries: ActivityEntry[] = [
      ...signIns,
      ...(listings.rows as ListingRow[]).map((r) => ({
        type: 'listing_created' as const,
        timestamp: r.ts,
        summary: `Listed ${r.brand} ${r.model}`,
        link: { kind: 'auction' as const, id: r.id },
      })),
      ...(bids.rows as BidRow[]).map((r) => ({
        type: 'bid_placed' as const,
        timestamp: r.ts,
        summary: `Placed bid of ${gbp(r.amount)} on ${r.brand} ${r.model}`,
        link: { kind: 'bid' as const, id: r.id },
      })),
      ...(wonAuctions.rows as WonRow[]).map((r) => ({
        type: 'auction_won' as const,
        timestamp: r.ts,
        summary: `Won auction ${r.brand} ${r.model} (${gbp(r.amount)})`,
        link: { kind: 'auction' as const, id: r.auctionId },
      })),
      ...transactions,
      ...disputes,
    ];

    return this.merge(entries);
  }

  private async signIns(userId: string): Promise<ActivityEntry[]> {
    const result = await this.db.execute(
      sql`SELECT "createdAt" AS ts
          FROM session
          WHERE "userId" = ${userId}
          ORDER BY "createdAt" DESC
          LIMIT ${SOURCE_LIMIT}`,
    );
    return (result.rows as { ts: Date }[]).map((r) => ({
      type: 'sign_in' as const,
      timestamp: r.ts,
      summary: 'Signed in',
    }));
  }

  private async transactionsFor(
    party: 'seller' | 'dealer',
    userId: string,
  ): Promise<ActivityEntry[]> {
    const column = party === 'seller' ? sql`t.seller_id` : sql`t.dealer_id`;
    const result = await this.db.execute(
      sql`SELECT t.id, t.status, t.amount, t.created_at AS ts, a.brand, a.model
          FROM transactions t
          JOIN auctions a ON t.auction_id = a.id
          WHERE ${column} = ${userId}
          ORDER BY t.created_at DESC
          LIMIT ${SOURCE_LIMIT}`,
    );
    return (result.rows as TransactionRow[]).map((r) => ({
      type: 'transaction' as const,
      timestamp: r.ts,
      summary: `Transaction ${humanize(r.status)} — ${r.brand} ${r.model} (${gbp(r.amount)})`,
      link: { kind: 'transaction' as const, id: r.id },
    }));
  }

  private async disputesFor(
    party: 'seller' | 'dealer',
    userId: string,
  ): Promise<ActivityEntry[]> {
    const column = party === 'seller' ? sql`t.seller_id` : sql`t.dealer_id`;
    const result = await this.db.execute(
      sql`SELECT d.id, d.status, d.created_at AS ts, a.brand, a.model
          FROM disputes d
          JOIN transactions t ON d.transaction_id = t.id
          JOIN auctions a ON t.auction_id = a.id
          WHERE ${column} = ${userId}
          ORDER BY d.created_at DESC
          LIMIT ${SOURCE_LIMIT}`,
    );
    return (result.rows as DisputeRow[]).map((r) => ({
      type: 'dispute' as const,
      timestamp: r.ts,
      summary: `Dispute ${humanize(r.status)} on ${r.brand} ${r.model}`,
      link: { kind: 'dispute' as const, id: r.id },
    }));
  }

  private merge(entries: ActivityEntry[]): ActivityEntry[] {
    return entries
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, TIMELINE_LIMIT);
  }
}

type ListingRow = { id: string; brand: string; model: string; ts: Date };
type BidRow = {
  id: string;
  amount: number;
  brand: string;
  model: string;
  ts: Date;
};
type WonRow = {
  auctionId: string;
  amount: number;
  brand: string;
  model: string;
  ts: Date;
};
type TransactionRow = {
  id: string;
  status: string;
  amount: number;
  brand: string;
  model: string;
  ts: Date;
};
type DisputeRow = {
  id: string;
  status: string;
  brand: string;
  model: string;
  ts: Date;
};
