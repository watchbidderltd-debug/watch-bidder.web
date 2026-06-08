import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';

type AuctionRow = {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  hasBox: boolean;
  hasPapers: boolean;
  description: string;
  aiValuationMin: number;
  aiValuationMax: number;
  audience: string;
  status: string;
  cancellationReason: string | null;
  photos: string[];
  endsAt: Date;
  createdAt: Date;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
};

type AuctionBidRow = {
  id: string;
  amount: number;
  status: string;
  createdAt: Date;
  dealerId: string;
  dealerName: string;
  dealerEmail: string;
  dealerBusinessName: string | null;
};

type AuctionTransactionRow = {
  id: string;
  status: string;
  amount: number;
  createdAt: Date;
};

export type AuctionDetail = AuctionRow & {
  bids: AuctionBidRow[];
  transaction: AuctionTransactionRow | null;
};

@Injectable()
export class AdminAuctionsService {
  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  async getAuction(id: string): Promise<AuctionDetail> {
    const [auctionResult, bidsResult, txResult] = await Promise.all([
      this.db.execute(
        sql`SELECT
              a.id,
              a.brand,
              a.model,
              a.reference,
              a.serial,
              a.year,
              a.condition,
              a.has_box            AS "hasBox",
              a.has_papers         AS "hasPapers",
              a.description,
              a.ai_valuation_min   AS "aiValuationMin",
              a.ai_valuation_max   AS "aiValuationMax",
              a.audience,
              a.status,
              a.cancellation_reason AS "cancellationReason",
              a.photos,
              a.ends_at            AS "endsAt",
              a.created_at         AS "createdAt",
              a.seller_id          AS "sellerId",
              su.name              AS "sellerName",
              su.email             AS "sellerEmail"
            FROM auctions a
            JOIN "user" su ON a.seller_id = su.id
            WHERE a.id = ${id}
            LIMIT 1`,
      ),
      this.db.execute(
        sql`SELECT
              b.id,
              b.amount,
              b.status,
              b.created_at         AS "createdAt",
              b.dealer_id          AS "dealerId",
              du.name              AS "dealerName",
              du.email             AS "dealerEmail",
              da.business_name     AS "dealerBusinessName"
            FROM bids b
            JOIN "user" du ON b.dealer_id = du.id
            LEFT JOIN dealer_applications da
              ON da.user_id = du.id AND da.status = 'approved'
            WHERE b.auction_id = ${id}
            ORDER BY b.amount DESC`,
      ),
      this.db.execute(
        sql`SELECT id, status, amount, created_at AS "createdAt"
            FROM transactions
            WHERE auction_id = ${id}
            ORDER BY created_at DESC
            LIMIT 1`,
      ),
    ]);

    const auction = auctionResult.rows[0] as AuctionRow | undefined;
    if (!auction) throw new NotFoundException('Auction not found');

    return {
      ...auction,
      bids: bidsResult.rows as AuctionBidRow[],
      transaction: (txResult.rows[0] as AuctionTransactionRow) ?? null,
    };
  }
}
