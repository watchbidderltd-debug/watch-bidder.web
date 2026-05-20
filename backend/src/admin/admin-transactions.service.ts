import {
  Inject,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { sql } from 'drizzle-orm';
import * as nodemailer from 'nodemailer';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { NotificationsService } from '../notifications/notifications.service';

type TransactionRow = {
  id: string;
  status: string;
  amount: number;
  cancellationReason: string | null;
  paymentStatus: string | null;
  createdAt: Date;
  brand: string;
  model: string;
  audience: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  dealerId: string;
  dealerName: string;
  dealerEmail: string;
  hasOpenDispute: boolean;
};

type TransactionEvent = {
  id: string;
  event: string;
  actor: string;
  description: string;
  visibleTo: string | null;
  createdAt: Date;
};

type TransactionDetailRow = TransactionRow & {
  auctionId: string;
  fulfilmentMethod: string | null;
  trackingCarrier: string | null;
  trackingNumber: string | null;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  disputeRaisedAt: Date | null;
  completedAt: Date | null;
  updatedAt: Date;
  events: TransactionEvent[];
};

export type PaginatedTransactions = {
  items: TransactionRow[];
  total: number;
  page: number;
  limit: number;
};

@Injectable()
export class AdminTransactionsService {
  private transporter: nodemailer.Transporter;

  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private notifications: NotificationsService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async listTransactions(
    page: number,
    limit: number,
    status?: string,
    disputes?: string, // 'all' | 'open' | 'resolved'
  ): Promise<PaginatedTransactions> {
    const offset = (page - 1) * limit;

    const statusFilter =
      status === 'active'
        ? sql`AND t.status NOT IN ('completed', 'cancelled', 'frozen')`
        : status && status !== 'all'
          ? sql`AND t.status = ${status}`
          : sql``;

    const disputeFilter =
      disputes === 'open'
        ? sql`AND EXISTS (
              SELECT 1 FROM disputes d
              WHERE d.transaction_id = t.id AND d.status = 'open'
            )`
        : disputes === 'resolved'
          ? sql`AND EXISTS (
                SELECT 1 FROM disputes d
                WHERE d.transaction_id = t.id AND d.status = 'resolved'
              )`
          : sql``;

    const filter = sql`${statusFilter} ${disputeFilter}`;

    const [rows, countResult] = await Promise.all([
      this.db.execute(
        sql`SELECT
              t.id,
              t.status,
              t.amount,
              t.cancellation_reason AS "cancellationReason",
              t.payment_status      AS "paymentStatus",
              t.created_at          AS "createdAt",
              a.brand,
              a.model,
              a.audience,
              t.seller_id           AS "sellerId",
              su.name               AS "sellerName",
              su.email              AS "sellerEmail",
              t.dealer_id           AS "dealerId",
              du.name               AS "dealerName",
              du.email              AS "dealerEmail",
              EXISTS (
                SELECT 1 FROM disputes d
                WHERE d.transaction_id = t.id AND d.status = 'open'
              ) AS "hasOpenDispute"
            FROM transactions t
            JOIN auctions a ON t.auction_id = a.id
            JOIN "user" su ON t.seller_id = su.id
            JOIN "user" du ON t.dealer_id = du.id
            WHERE 1=1 ${filter}
            ORDER BY t.created_at DESC
            LIMIT ${limit} OFFSET ${offset}`,
      ),
      this.db.execute(
        sql`SELECT COUNT(*)::int AS total
            FROM transactions t
            WHERE 1=1 ${filter}`,
      ),
    ]);

    return {
      items: rows.rows as TransactionRow[],
      total: (countResult.rows[0] as { total: number }).total,
      page,
      limit,
    };
  }

  async getTransaction(id: string): Promise<TransactionDetailRow> {
    const [txResult, eventsResult] = await Promise.all([
      this.db.execute(
        sql`SELECT
              t.id,
              t.status,
              t.amount,
              t.cancellation_reason AS "cancellationReason",
              t.payment_status      AS "paymentStatus",
              t.fulfilment_method   AS "fulfilmentMethod",
              t.tracking_carrier    AS "trackingCarrier",
              t.tracking_number     AS "trackingNumber",
              t.shipped_at          AS "shippedAt",
              t.delivered_at        AS "deliveredAt",
              t.dispute_raised_at   AS "disputeRaisedAt",
              t.completed_at        AS "completedAt",
              t.created_at          AS "createdAt",
              t.updated_at          AS "updatedAt",
              t.auction_id          AS "auctionId",
              a.brand,
              a.model,
              a.audience,
              t.seller_id           AS "sellerId",
              su.name               AS "sellerName",
              su.email              AS "sellerEmail",
              t.dealer_id           AS "dealerId",
              du.name               AS "dealerName",
              du.email              AS "dealerEmail"
            FROM transactions t
            JOIN auctions a ON t.auction_id = a.id
            JOIN "user" su ON t.seller_id = su.id
            JOIN "user" du ON t.dealer_id = du.id
            WHERE t.id = ${id}
            LIMIT 1`,
      ),
      this.db.execute(
        sql`SELECT id, event, actor, description,
                   visible_to AS "visibleTo", created_at AS "createdAt"
            FROM transaction_events
            WHERE transaction_id = ${id}
            ORDER BY created_at ASC`,
      ),
    ]);

    const row = txResult.rows[0] as
      | Omit<TransactionDetailRow, 'events'>
      | undefined;
    if (!row) throw new NotFoundException('Transaction not found');
    return { ...row, events: eventsResult.rows as TransactionEvent[] };
  }

  async cancelTransaction(id: string, note?: string): Promise<void> {
    const result = await this.db.execute(
      sql`SELECT t.id, t.status,
                 t.seller_id AS "sellerId", t.dealer_id AS "dealerId",
                 a.brand, a.model, a.audience,
                 su.name AS "sellerName", su.email AS "sellerEmail",
                 du.name AS "dealerName", du.email AS "dealerEmail"
          FROM transactions t
          JOIN auctions a ON t.auction_id = a.id
          JOIN "user" su ON t.seller_id = su.id
          JOIN "user" du ON t.dealer_id = du.id
          WHERE t.id = ${id}
          LIMIT 1`,
    );

    const tx = result.rows[0] as
      | {
          id: string;
          status: string;
          sellerId: string;
          dealerId: string;
          brand: string;
          model: string;
          audience: string;
          sellerName: string;
          sellerEmail: string;
          dealerName: string;
          dealerEmail: string;
        }
      | undefined;

    if (!tx) throw new NotFoundException('Transaction not found');
    if (tx.status === 'cancelled') {
      throw new BadRequestException('Transaction is already cancelled');
    }
    if (tx.status === 'completed') {
      throw new BadRequestException('Cannot cancel a completed transaction');
    }

    await this.db.execute(
      sql`UPDATE transactions
          SET status = 'cancelled',
              cancellation_reason = 'admin_cancelled',
              updated_at = now()
          WHERE id = ${id}`,
    );

    const description = note
      ? `Transaction cancelled by admin. Note: ${note}`
      : 'Transaction cancelled by admin.';

    await this.db.execute(
      sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
          VALUES (${id}, 'cancelled', 'system', ${description})`,
    );

    const baseMsg = `Your ${tx.brand} ${tx.model} transaction has been cancelled by Luvore.`;
    const notifMessage = note ? `${baseMsg} Note: "${note}"` : baseMsg;

    const sellerLink =
      tx.audience === 'dealers'
        ? `/dealer/transactions/${id}`
        : `/seller/transactions/${id}`;

    await this.notifications.createAndEmit(
      tx.sellerId,
      'transaction_cancelled',
      notifMessage,
      { transactionId: id, link: sellerLink },
    );
    await this.notifications.createAndEmit(
      tx.dealerId,
      'transaction_cancelled',
      notifMessage,
      { transactionId: id, link: `/dealer/transactions/${id}` },
    );

    const subject = `Your ${tx.brand} ${tx.model} transaction has been cancelled`;
    const makeHtml = (recipientName: string) => `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5;max-width:560px;width:100%;">
        <tr>
          <td style="background:#111023;padding:28px 40px;text-align:center;">
            <span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">Luvore</span>
          </td>
        </tr>
        <tr><td style="height:4px;background:#00DCAB;"></td></tr>
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#070707;">Transaction cancelled</p>
            <p style="margin:0 0 24px;font-size:15px;color:#707070;line-height:1.6;">
              Hi ${recipientName}, your transaction for
              <strong style="color:#070707;">${tx.brand} ${tx.model}</strong>
              has been cancelled by the Luvore team.
            </p>
            ${
              note
                ? `<div style="background:#f8f8f8;border-left:3px solid #00DCAB;padding:12px 16px;margin-bottom:24px;border-radius:0 8px 8px 0;">
                <p style="margin:0;font-size:13px;color:#404040;line-height:1.5;"><strong>Admin note:</strong> ${note}</p>
              </div>`
                : ''
            }
            <p style="margin:0;font-size:14px;color:#707070;line-height:1.6;">
              If you have questions, contact us at
              <a href="mailto:support@luvore.com" style="color:#00DCAB;">support@luvore.com</a>.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px;border-top:1px solid #f0f0f0;text-align:center;">
            <p style="margin:0;font-size:12px;color:#b0b0b0;">© ${new Date().getFullYear()} Luvore. All rights reserved.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    for (const [email, name] of [
      [tx.sellerEmail, tx.sellerName],
      [tx.dealerEmail, tx.dealerName],
    ] as [string, string][]) {
      try {
        await this.transporter.sendMail({
          from: process.env.SMTP_FROM ?? 'noreply@luvore.com',
          to: email,
          subject,
          html: makeHtml(name),
        });
      } catch (err) {
        console.error(
          '[AdminTransactionsService] Failed to send cancellation email to',
          email,
          err,
        );
      }
    }
  }

  async getTransactionConversation(txId: string): Promise<unknown> {
    const convRows = await this.db.execute(
      sql`SELECT c.id
          FROM conversations c
          JOIN transactions t ON (
            (c.user_a_id = t.seller_id AND c.user_b_id = t.dealer_id)
            OR
            (c.user_a_id = t.dealer_id AND c.user_b_id = t.seller_id)
          )
          WHERE t.id = ${txId}
          LIMIT 1`,
    );

    const conv = convRows.rows[0] as { id: string } | undefined;
    if (!conv) return { messages: [] };

    const msgRows = await this.db.execute(
      sql`SELECT
            m.id,
            m.text,
            m.created_at  AS "createdAt",
            m.sender_id   AS "senderId",
            u.name        AS "senderName",
            u.role        AS "senderRole"
          FROM messages m
          JOIN "user" u ON m.sender_id = u.id
          WHERE m.conversation_id = ${conv.id}
          ORDER BY m.created_at ASC`,
    );

    return { conversationId: conv.id, messages: msgRows.rows };
  }
}
