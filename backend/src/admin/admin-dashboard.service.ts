import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';

export type DashboardMetrics = {
  activeAuctions: number;
  inProgressTransactions: number;
  openDisputes: number;
  transactionValue: { last30Days: number; lifetime: number };
  platformRevenue: { last30Days: number; lifetime: number };
  transactionVolumeSeries: { month: string; count: number; value: number }[];
  activeAuctionsSeries: { date: string; count: number }[];
};

@Injectable()
export class AdminDashboardService {
  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  async getMetrics(): Promise<DashboardMetrics> {
    const [counts, txValue, revenue, volumeRows, auctionRows] =
      await Promise.all([
        // Single round-trip for the three simple counts.
        this.db.execute(sql`
        SELECT
          (SELECT count(*) FROM auctions WHERE status = 'active')
            AS "activeAuctions",
          (SELECT count(*) FROM transactions
             WHERE status NOT IN ('complete', 'cancelled', 'frozen'))
            AS "inProgressTransactions",
          (SELECT count(*) FROM disputes WHERE status = 'open')
            AS "openDisputes"
      `),
        // Agreed price on completed transactions only — whole GBP.
        this.db.execute(sql`
        SELECT
          COALESCE(SUM(amount) FILTER (
            WHERE completed_at >= now() - interval '30 days'
          ), 0) AS "last30Days",
          COALESCE(SUM(amount), 0) AS "lifetime"
        FROM transactions
        WHERE status = 'complete'
      `),
        // Total platform fees actually charged (both sides) — stored in pence.
        this.db.execute(sql`
        SELECT
          COALESCE(SUM(amount_pence) FILTER (
            WHERE charged_at >= now() - interval '30 days'
          ), 0) AS "last30Days",
          COALESCE(SUM(amount_pence), 0) AS "lifetime"
        FROM fee_charges
      `),
        // Completed-transaction count + value grouped by month, last 6 months.
        this.db.execute(sql`
        SELECT
          to_char(date_trunc('month', completed_at), 'YYYY-MM') AS "month",
          count(*)::int AS "count",
          COALESCE(SUM(amount), 0)::int AS "value"
        FROM transactions
        WHERE status = 'complete'
          AND completed_at >= date_trunc('month', now())
            - interval '5 months'
        GROUP BY 1
      `),
        // Auctions created per day, last 7 days.
        this.db.execute(sql`
        SELECT
          to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS "date",
          count(*)::int AS "count"
        FROM auctions
        WHERE created_at >= date_trunc('day', now()) - interval '6 days'
        GROUP BY 1
      `),
      ]);

    const countRow = counts.rows[0] as Record<string, unknown> | undefined;
    const valueRow = txValue.rows[0] as Record<string, unknown> | undefined;
    const revenueRow = revenue.rows[0] as Record<string, unknown> | undefined;

    const volumeByMonth = new Map<string, { count: number; value: number }>();
    for (const r of volumeRows.rows as {
      month: string;
      count: number;
      value: number;
    }[]) {
      volumeByMonth.set(r.month, { count: r.count, value: r.value });
    }

    const auctionsByDay = new Map<string, number>();
    for (const r of auctionRows.rows as { date: string; count: number }[]) {
      auctionsByDay.set(r.date, r.count);
    }

    return {
      activeAuctions: Number(countRow?.activeAuctions ?? 0),
      inProgressTransactions: Number(countRow?.inProgressTransactions ?? 0),
      openDisputes: Number(countRow?.openDisputes ?? 0),
      transactionValue: {
        last30Days: Number(valueRow?.last30Days ?? 0),
        lifetime: Number(valueRow?.lifetime ?? 0),
      },
      platformRevenue: {
        // Pence in the table; expose whole GBP for the card.
        last30Days: Math.round(Number(revenueRow?.last30Days ?? 0) / 100),
        lifetime: Math.round(Number(revenueRow?.lifetime ?? 0) / 100),
      },
      transactionVolumeSeries: buildMonthBuckets(6).map((month) => {
        const hit = volumeByMonth.get(month);
        return { month, count: hit?.count ?? 0, value: hit?.value ?? 0 };
      }),
      activeAuctionsSeries: buildDayBuckets(7).map((date) => ({
        date,
        count: auctionsByDay.get(date) ?? 0,
      })),
    };
  }
}

// Zero-fill the full window in code so gaps render as honest zeros, not skips.
function buildMonthBuckets(months: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1),
    );
    out.push(
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
    );
  }
  return out;
}

function buildDayBuckets(days: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i),
    );
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
