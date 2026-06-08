import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { sql, type SQL } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';

// Derived bid outcome — computed from bid + auction status, never stored.
//   active    — auction still open, bid live
//   won       — bid accepted
//   lost      — auction ended/closed without this bid accepted
//   withdrawn — bid cancelled by the dealer
//   frozen    — bid frozen via suspension
export type BidOutcome = 'active' | 'won' | 'lost' | 'withdrawn' | 'frozen';

type BidRow = {
  id: string;
  auctionId: string;
  amount: number;
  status: string;
  createdAt: Date;
  dealerId: string;
  dealerName: string;
  dealerBusinessName: string | null;
  brand: string;
  model: string;
  reference: string;
  auctionStatus: string;
  outcome: BidOutcome;
};

type BidDetailRow = BidRow & {
  cancellationReason: string | null;
  dealerEmail: string;
  // Auction context
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  serial: string;
  year: string;
  condition: string;
  audience: string;
  auctionEndsAt: Date;
  auctionCreatedAt: Date;
  auctionCancellationReason: string | null;
  // Resulting transaction (null when this bid never converted)
  transactionId: string | null;
  transactionStatus: string | null;
  transactionAmount: number | null;
  transactionCreatedAt: Date | null;
};

export type BidFilters = {
  dealer?: string;
  auctionId?: string;
  dateFrom?: string;
  dateTo?: string;
  outcome?: string;
  amountMin?: string;
  amountMax?: string;
  brand?: string;
};

export type PaginatedBids = {
  items: BidRow[];
  total: number;
  page: number;
  limit: number;
};

// Reusable outcome CASE expression (b = bids, a = auctions).
const OUTCOME_CASE = sql`CASE
  WHEN b.status = 'accepted' THEN 'won'
  WHEN b.status = 'cancelled' THEN 'withdrawn'
  WHEN b.status = 'frozen' THEN 'frozen'
  WHEN b.status = 'declined' THEN 'lost'
  WHEN b.status = 'active' AND a.status = 'active' THEN 'active'
  ELSE 'lost'
END`;

// Latest non-draft business name for a dealer (correlated subquery so the
// main query stays one-row-per-bid even with multiple applications).
const BUSINESS_NAME = sql`(
  SELECT da.business_name
  FROM dealer_applications da
  WHERE da.user_id = b.dealer_id AND da.status <> 'draft'
  ORDER BY da.submitted_at DESC
  LIMIT 1
)`;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AdminBidsService {
  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  private buildFilter(f: BidFilters): SQL {
    const parts: SQL[] = [];

    if (f.dealer) {
      const like = `%${f.dealer}%`;
      parts.push(
        sql`AND (du.name ILIKE ${like} OR du.email ILIKE ${like} OR EXISTS (
              SELECT 1 FROM dealer_applications da
              WHERE da.user_id = b.dealer_id AND da.business_name ILIKE ${like}
            ))`,
      );
    }
    if (f.auctionId) {
      parts.push(sql`AND b.auction_id::text ILIKE ${`%${f.auctionId}%`}`);
    }
    // Normalise dates so a malformed param is ignored, not passed to Postgres
    // (which would throw on an invalid timestamp and 500 the request).
    const from = f.dateFrom ? new Date(f.dateFrom) : null;
    const to = f.dateTo ? new Date(f.dateTo) : null;
    if (from && !Number.isNaN(from.getTime())) {
      parts.push(sql`AND b.created_at >= ${from.toISOString()}`);
    }
    if (to && !Number.isNaN(to.getTime())) {
      parts.push(sql`AND b.created_at <= ${to.toISOString()}`);
    }
    if (f.brand) {
      parts.push(sql`AND a.brand ILIKE ${`%${f.brand}%`}`);
    }
    const min = f.amountMin ? parseInt(f.amountMin, 10) : NaN;
    const max = f.amountMax ? parseInt(f.amountMax, 10) : NaN;
    if (!Number.isNaN(min)) parts.push(sql`AND b.amount >= ${min}`);
    if (!Number.isNaN(max)) parts.push(sql`AND b.amount <= ${max}`);

    // Outcome filter — translate to the same predicates the CASE uses.
    switch (f.outcome) {
      case 'won':
        parts.push(sql`AND b.status = 'accepted'`);
        break;
      case 'withdrawn':
        parts.push(sql`AND b.status = 'cancelled'`);
        break;
      case 'frozen':
        parts.push(sql`AND b.status = 'frozen'`);
        break;
      case 'active':
        parts.push(sql`AND b.status = 'active' AND a.status = 'active'`);
        break;
      case 'lost':
        parts.push(
          sql`AND (b.status = 'declined' OR (b.status = 'active' AND a.status <> 'active'))`,
        );
        break;
    }

    return parts.length ? sql.join(parts, sql` `) : sql``;
  }

  async listBids(
    page: number,
    limit: number,
    filters: BidFilters,
  ): Promise<PaginatedBids> {
    const offset = (page - 1) * limit;
    const filter = this.buildFilter(filters);

    const [rows, countResult] = await Promise.all([
      this.db.execute(
        sql`SELECT
              b.id,
              b.auction_id   AS "auctionId",
              b.amount,
              b.status,
              b.created_at   AS "createdAt",
              b.dealer_id    AS "dealerId",
              du.name        AS "dealerName",
              ${BUSINESS_NAME} AS "dealerBusinessName",
              a.brand,
              a.model,
              a.reference,
              a.status       AS "auctionStatus",
              ${OUTCOME_CASE} AS "outcome"
            FROM bids b
            JOIN auctions a ON b.auction_id = a.id
            JOIN "user" du ON b.dealer_id = du.id
            WHERE 1=1 ${filter}
            ORDER BY b.created_at DESC
            LIMIT ${limit} OFFSET ${offset}`,
      ),
      this.db.execute(
        sql`SELECT COUNT(*)::int AS total
            FROM bids b
            JOIN auctions a ON b.auction_id = a.id
            JOIN "user" du ON b.dealer_id = du.id
            WHERE 1=1 ${filter}`,
      ),
    ]);

    return {
      items: rows.rows as BidRow[],
      total: (countResult.rows[0] as { total: number }).total,
      page,
      limit,
    };
  }

  async getBid(id: string): Promise<BidDetailRow> {
    // Guard a malformed id — comparing a non-UUID against the uuid column
    // throws in Postgres; a bad id is simply "not found".
    if (!UUID_RE.test(id)) throw new NotFoundException('Bid not found');

    const result = await this.db.execute(
      sql`SELECT
            b.id,
            b.auction_id   AS "auctionId",
            b.amount,
            b.status,
            b.cancellation_reason AS "cancellationReason",
            b.created_at   AS "createdAt",
            b.dealer_id    AS "dealerId",
            du.name        AS "dealerName",
            du.email       AS "dealerEmail",
            ${BUSINESS_NAME} AS "dealerBusinessName",
            a.brand,
            a.model,
            a.reference,
            a.serial,
            a.year,
            a.condition,
            a.audience,
            a.status       AS "auctionStatus",
            a.ends_at      AS "auctionEndsAt",
            a.created_at   AS "auctionCreatedAt",
            a.cancellation_reason AS "auctionCancellationReason",
            a.seller_id    AS "sellerId",
            su.name        AS "sellerName",
            su.email       AS "sellerEmail",
            t.id           AS "transactionId",
            t.status       AS "transactionStatus",
            t.amount       AS "transactionAmount",
            t.created_at   AS "transactionCreatedAt",
            ${OUTCOME_CASE} AS "outcome"
          FROM bids b
          JOIN auctions a ON b.auction_id = a.id
          JOIN "user" du ON b.dealer_id = du.id
          JOIN "user" su ON a.seller_id = su.id
          LEFT JOIN transactions t ON t.bid_id = b.id
          WHERE b.id = ${id}
          LIMIT 1`,
    );

    const row = result.rows[0] as BidDetailRow | undefined;
    if (!row) throw new NotFoundException('Bid not found');
    return row;
  }
}
