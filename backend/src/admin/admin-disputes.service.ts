import {
  Inject,
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { AdminTransactionsService } from './admin-transactions.service';
import { NotificationsService } from '../notifications/notifications.service';
import { FeeService } from '../stripe/fee.service';

type ResolveTxRow = {
  id: string;
  status: string;
  sellerId: string;
  dealerId: string;
  brand: string;
  model: string;
  audience: string;
};

@Injectable()
export class AdminDisputesService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private transactions: AdminTransactionsService,
    private notifications: NotificationsService,
    private fee: FeeService,
  ) {}

  async listDisputes(
    page: number,
    limit: number,
    opts: {
      status?: string;
      disputeType?: string;
      dateFrom?: string;
      dateTo?: string;
      claimedBy?: string; // 'all' | 'unclaimed' | admin-user-id
      sortBy?: string; // 'filed_at' | 'last_update' | 'status'
      sortDir?: string; // 'asc' | 'desc'
    } = {},
  ): Promise<{
    items: unknown[];
    total: number;
    page: number;
    limit: number;
    hasActiveFilters: boolean;
  }> {
    const offset = (page - 1) * limit;

    const filters: ReturnType<typeof sql>[] = [];

    if (opts.status && opts.status !== 'all') {
      filters.push(sql`AND d.status = ${opts.status}`);
    }
    if (opts.disputeType && opts.disputeType !== 'all') {
      filters.push(sql`AND d.dispute_type = ${opts.disputeType}`);
    }
    if (opts.dateFrom) {
      filters.push(sql`AND d.created_at >= ${opts.dateFrom}::timestamptz`);
    }
    if (opts.dateTo) {
      filters.push(
        sql`AND d.created_at < (${opts.dateTo}::date + interval '1 day')`,
      );
    }
    if (opts.claimedBy === 'unclaimed') {
      filters.push(sql`AND d.claimed_by IS NULL`);
    } else if (opts.claimedBy && opts.claimedBy !== 'all') {
      filters.push(sql`AND d.claimed_by = ${opts.claimedBy}`);
    }

    const hasActiveFilters =
      (!!opts.status && opts.status !== 'all') ||
      (!!opts.disputeType && opts.disputeType !== 'all') ||
      !!opts.dateFrom ||
      !!opts.dateTo ||
      (!!opts.claimedBy && opts.claimedBy !== 'all');

    const filterClause = filters.reduce((acc, f) => sql`${acc} ${f}`, sql``);

    const orderCol =
      opts.sortBy === 'last_update'
        ? sql`d.updated_at`
        : opts.sortBy === 'status'
          ? sql`d.status`
          : sql`d.created_at`;
    const orderDir = opts.sortDir === 'asc' ? sql`ASC` : sql`DESC`;

    const [rows, countResult] = await Promise.all([
      this.db.execute(
        sql`SELECT
              d.id,
              d.status,
              d.dispute_type      AS "disputeType",
              d.issue_category    AS "issueCategory",
              d.created_at        AS "createdAt",
              d.updated_at        AS "updatedAt",
              d.claimed_by        AS "claimedBy",
              d.claimed_at        AS "claimedAt",
              t.id                AS "transactionId",
              t.amount,
              a.brand,
              a.model,
              a.reference,
              seller.name         AS "sellerName",
              dealer.name         AS "dealerName",
              sub.name            AS "submitterName",
              sub.role            AS "submitterRole",
              cu.name             AS "claimedByName"
            FROM disputes d
            JOIN transactions t  ON d.transaction_id = t.id
            JOIN auctions a      ON t.auction_id = a.id
            JOIN "user" sub      ON d.submitter_id = sub.id
            JOIN "user" seller   ON t.seller_id = seller.id
            JOIN "user" dealer   ON t.dealer_id = dealer.id
            LEFT JOIN "user" cu  ON d.claimed_by = cu.id
            WHERE 1=1 ${filterClause}
            ORDER BY ${orderCol} ${orderDir}
            LIMIT ${limit} OFFSET ${offset}`,
      ),
      this.db.execute(
        sql`SELECT COUNT(*)::int AS total
            FROM disputes d
            WHERE 1=1 ${filterClause}`,
      ),
    ]);

    return {
      items: rows.rows,
      total: (countResult.rows[0] as { total: number }).total,
      page,
      limit,
      hasActiveFilters,
    };
  }

  async listDisputeClaimants(): Promise<{ id: string; name: string }[]> {
    const rows = await this.db.execute(
      sql`SELECT DISTINCT u.id, u.name
          FROM disputes d
          JOIN "user" u ON d.claimed_by = u.id
          WHERE d.claimed_by IS NOT NULL
          ORDER BY u.name`,
    );
    return rows.rows as { id: string; name: string }[];
  }

  async getDispute(
    disputeId: string,
    requestingAdminId: string,
  ): Promise<unknown> {
    const [dRows, txRows, convRows] = await Promise.all([
      this.db.execute(
        sql`SELECT
              d.id,
              d.status,
              d.issue_category        AS "issueCategory",
              d.description,
              d.preferred_outcome     AS "preferredOutcome",
              d.additional_notes      AS "additionalNotes",
              d.evidence_urls         AS "evidenceUrls",
              d.created_at            AS "createdAt",
              d.claimed_by            AS "claimedBy",
              d.claimed_at            AS "claimedAt",
              d.internal_notes        AS "internalNotes",
              d.resolved_at           AS "resolvedAt",
              d.resolution_outcome    AS "resolutionOutcome",
              d.resolution_note       AS "resolutionNote",
              d.resolved_by           AS "resolvedBy",
              d.resolution_price      AS "resolutionPrice",
              d.transaction_id        AS "transactionId",
              sub.id                  AS "submitterId",
              sub.name                AS "submitterName",
              sub.role                AS "submitterRole",
              cu.name                 AS "claimedByName"
            FROM disputes d
            JOIN "user" sub ON d.submitter_id = sub.id
            LEFT JOIN "user" cu ON d.claimed_by = cu.id
            WHERE d.id = ${disputeId}
            LIMIT 1`,
      ),
      this.db.execute(
        sql`SELECT
              t.id,
              t.status,
              t.amount,
              t.fulfilment_method       AS "fulfilmentMethod",
              t.revised_price_proposal  AS "revisedPriceProposal",
              t.created_at              AS "createdAt",
              t.seller_id               AS "sellerId",
              t.dealer_id               AS "dealerId",
              a.brand,
              a.model,
              a.audience,
              su.name                   AS "sellerName",
              su.email                  AS "sellerEmail",
              du.name                   AS "dealerName",
              du.email                  AS "dealerEmail"
            FROM disputes d
            JOIN transactions t ON d.transaction_id = t.id
            JOIN auctions a ON t.auction_id = a.id
            JOIN "user" su ON t.seller_id = su.id
            JOIN "user" du ON t.dealer_id = du.id
            WHERE d.id = ${disputeId}
            LIMIT 1`,
      ),
      this.db.execute(
        sql`SELECT c.id AS "conversationId"
            FROM disputes d
            JOIN transactions t ON d.transaction_id = t.id
            JOIN conversations c ON (
              (c.user_a_id = t.seller_id AND c.user_b_id = t.dealer_id)
              OR
              (c.user_a_id = t.dealer_id AND c.user_b_id = t.seller_id)
            )
            WHERE d.id = ${disputeId}
            LIMIT 1`,
      ),
    ]);

    const dispute = dRows.rows[0] as
      | { claimedBy: string | null; [key: string]: unknown }
      | undefined;
    if (!dispute) throw new NotFoundException('Dispute not found');
    const tx = txRows.rows[0];
    const conv = convRows.rows[0] as { conversationId: string } | undefined;

    return {
      ...dispute,
      claimedByMe: dispute.claimedBy === requestingAdminId,
      transaction: tx,
      conversationId: conv?.conversationId ?? null,
    };
  }

  async claimDispute(
    disputeId: string,
    adminId: string,
    force: boolean,
  ): Promise<void> {
    const rows = await this.db.execute(
      sql`SELECT id, status, claimed_by AS "claimedBy"
          FROM disputes WHERE id = ${disputeId} LIMIT 1`,
    );
    const dispute = rows.rows[0] as
      | { id: string; status: string; claimedBy: string | null }
      | undefined;
    if (!dispute) throw new NotFoundException('Dispute not found');
    if (dispute.status === 'resolved') {
      throw new BadRequestException('Dispute is already resolved');
    }
    if (dispute.claimedBy && dispute.claimedBy !== adminId && !force) {
      throw new ConflictException('Dispute is claimed by another admin');
    }

    await this.db.execute(
      sql`UPDATE disputes
          SET claimed_by = ${adminId}, claimed_at = now(), updated_at = now()
          WHERE id = ${disputeId}`,
    );
  }

  async addDisputeNote(
    disputeId: string,
    adminId: string,
    text: string,
  ): Promise<void> {
    const adminRows = await this.db.execute(
      sql`SELECT name FROM "user" WHERE id = ${adminId} LIMIT 1`,
    );
    const adminName =
      (adminRows.rows[0] as { name: string } | undefined)?.name ?? 'Admin';

    const note = {
      text,
      adminId,
      adminName,
      createdAt: new Date().toISOString(),
    };

    await this.db.execute(
      sql`UPDATE disputes
          SET internal_notes = internal_notes || ${JSON.stringify([note])}::jsonb,
              updated_at = now()
          WHERE id = ${disputeId}`,
    );
  }

  async resolveDispute(
    disputeId: string,
    adminId: string,
    outcome: 'cancel' | 'complete' | 'resume',
    note?: string,
  ): Promise<void> {
    const dRows = await this.db.execute(
      sql`SELECT id, status, claimed_by AS "claimedBy",
                 transaction_id AS "transactionId"
          FROM disputes WHERE id = ${disputeId} LIMIT 1`,
    );
    const dispute = dRows.rows[0] as
      | {
          id: string;
          status: string;
          claimedBy: string | null;
          transactionId: string;
        }
      | undefined;
    if (!dispute) throw new NotFoundException('Dispute not found');
    if (dispute.status === 'resolved') {
      throw new BadRequestException('Dispute is already resolved');
    }
    if (dispute.claimedBy !== adminId) {
      throw new BadRequestException('Claim this dispute before resolving');
    }

    const txId = dispute.transactionId;

    const adminRows = await this.db.execute(
      sql`SELECT name FROM "user" WHERE id = ${adminId} LIMIT 1`,
    );
    const adminName =
      (adminRows.rows[0] as { name: string } | undefined)?.name ?? 'Admin';

    if (outcome === 'cancel') {
      // cancelTransaction handles status, event, in-app + email notifications.
      await this.transactions.cancelTransaction(txId, note);
    } else if (outcome === 'complete') {
      await this.completeViaResolution(txId, note);
    } else {
      await this.resumeViaResolution(txId);
    }

    // Lift the dispute gate on the transaction so steps can advance again.
    await this.db.execute(
      sql`UPDATE transactions
          SET dispute_raised_at = NULL, updated_at = now()
          WHERE id = ${txId}`,
    );

    await this.db.execute(
      sql`UPDATE disputes
          SET status = 'resolved',
              resolved_at = now(),
              resolution_outcome = ${outcome},
              resolution_note = ${note ?? null},
              resolved_by = ${adminName},
              updated_at = now()
          WHERE id = ${disputeId}`,
    );
  }

  private async loadResolveTx(txId: string): Promise<ResolveTxRow> {
    const rows = await this.db.execute(
      sql`SELECT t.id, t.status,
                 t.seller_id AS "sellerId", t.dealer_id AS "dealerId",
                 a.brand, a.model, a.audience
          FROM transactions t
          JOIN auctions a ON t.auction_id = a.id
          WHERE t.id = ${txId} LIMIT 1`,
    );
    const tx = rows.rows[0] as ResolveTxRow | undefined;
    if (!tx) throw new NotFoundException('Transaction not found');
    return tx;
  }

  private async notifyBoth(
    tx: ResolveTxRow,
    type: string,
    message: string,
  ): Promise<void> {
    const sellerLink =
      tx.audience === 'dealers'
        ? `/dealer/transactions/${tx.id}`
        : `/seller/transactions/${tx.id}`;
    await this.notifications.createAndEmit(tx.sellerId, type, message, {
      transactionId: tx.id,
      link: sellerLink,
    });
    await this.notifications.createAndEmit(tx.dealerId, type, message, {
      transactionId: tx.id,
      link: `/dealer/transactions/${tx.id}`,
    });
  }

  private async completeViaResolution(
    txId: string,
    note?: string,
  ): Promise<void> {
    const tx = await this.loadResolveTx(txId);
    if (tx.status === 'cancelled') {
      throw new BadRequestException('Transaction is already cancelled');
    }
    if (tx.status === 'complete') {
      throw new BadRequestException('Transaction is already completed');
    }

    await this.db.execute(
      sql`UPDATE transactions
          SET status = 'complete', completed_at = now(), updated_at = now()
          WHERE id = ${txId}`,
    );

    const description = note
      ? `Transaction marked complete by admin. Note: ${note}`
      : 'Transaction marked complete by admin.';
    await this.db.execute(
      sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
          VALUES (${txId}, 'transaction_complete', 'system', ${description})`,
    );

    await this.notifyBoth(
      tx,
      'transaction_completed',
      `Your ${tx.brand} ${tx.model} transaction has been completed by Watch Bidder.`,
    );

    // Fire-and-forget like the seller/dealer completion flow so a fee failure
    // does not roll back the resolution.
    void this.fee.chargeCompletionFees(txId).catch((err) => {
      console.error('[AdminDisputesService] completion fee charge error:', err);
    });
  }

  private async resumeViaResolution(txId: string): Promise<void> {
    const rows = await this.db.execute(
      sql`SELECT t.id, t.status,
                 t.seller_id AS "sellerId", t.dealer_id AS "dealerId",
                 t.verification_timer_paused_at AS "verificationTimerPausedAt",
                 t.verification_timer_paused_ms AS "verificationTimerPausedMs",
                 t.revised_price_proposal AS "revisedPriceProposal",
                 a.brand, a.model, a.audience
          FROM transactions t
          JOIN auctions a ON t.auction_id = a.id
          WHERE t.id = ${txId} LIMIT 1`,
    );
    const tx = rows.rows[0] as
      | (ResolveTxRow & {
          verificationTimerPausedAt: string | null;
          verificationTimerPausedMs: number | null;
          revisedPriceProposal: { status?: string } | null;
        })
      | undefined;
    if (!tx) throw new NotFoundException('Transaction not found');
    if (tx.status === 'cancelled' || tx.status === 'complete') {
      throw new BadRequestException('Transaction is already finalised');
    }

    // A pending revised-price proposal also holds the verification timer paused,
    // so only resume the timer if no proposal is keeping it paused.
    const proposalHoldsPause =
      !!tx.revisedPriceProposal &&
      tx.revisedPriceProposal.status !== 'withdrawn';
    const pausedAt = tx.verificationTimerPausedAt
      ? new Date(String(tx.verificationTimerPausedAt))
      : null;

    if (pausedAt && !proposalHoldsPause) {
      const accumulatedMs =
        (Number(tx.verificationTimerPausedMs) || 0) +
        (Date.now() - pausedAt.getTime());
      await this.db.execute(
        sql`UPDATE transactions
            SET verification_timer_paused_ms = ${accumulatedMs},
                verification_timer_paused_at = NULL,
                updated_at = now()
            WHERE id = ${txId}`,
      );
    }

    await this.db.execute(
      sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
          VALUES (${txId}, 'dispute_resolved', 'system', 'Dispute resolved by admin — transaction resumed.')`,
    );

    await this.notifyBoth(
      tx,
      'dispute_resolved',
      `The dispute on your ${tx.brand} ${tx.model} transaction has been resolved. The transaction has resumed.`,
    );
  }
}
