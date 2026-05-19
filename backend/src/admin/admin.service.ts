import {
  Inject,
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { sql } from 'drizzle-orm';
import * as nodemailer from 'nodemailer';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SETTINGS_REGISTRY } from './settings-registry';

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

type PaginatedTransactions = {
  items: TransactionRow[];
  total: number;
  page: number;
  limit: number;
};

type SellerRow = {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  suspendedAt: string | null;
  suspensionDeadlineAt: string | null;
};

type DealerRow = {
  id: string;
  userId: string;
  businessName: string;
  businessCity: string;
  addressFormatted: string;
  addressPlaceId: string;
  status: string;
  submittedAt: Date;
  updatedAt: Date;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  userCreatedAt: Date;
  subscriptionStatus: string | null;
  freeAccessEnabled: boolean;
  freeAccessNote: string | null;
  suspendedAt: string | null;
  suspensionDeadlineAt: string | null;
};

@Injectable()
export class AdminService {
  private transporter: nodemailer.Transporter;

  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private platformSettings: PlatformSettingsService,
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

  async listDealers(status?: string): Promise<DealerRow[]> {
    const whereClause =
      status && status !== 'all'
        ? sql`WHERE da.status = ${status}`
        : sql`WHERE da.status <> 'draft'`;

    const result = await this.db.execute(
      sql`SELECT
            da.id,
            da.user_id         AS "userId",
            da.business_name   AS "businessName",
            da.business_city   AS "businessCity",
            da.address_formatted AS "addressFormatted",
            da.address_place_id  AS "addressPlaceId",
            da.status,
            da.submitted_at    AS "submittedAt",
            da.updated_at      AS "updatedAt",
            u.name             AS "userName",
            u.email            AS "userEmail",
            u.phone            AS "userPhone",
            u."createdAt"      AS "userCreatedAt",
            u.subscription_status  AS "subscriptionStatus",
            u.free_access_enabled  AS "freeAccessEnabled",
            u.free_access_note     AS "freeAccessNote",
            u.suspended_at         AS "suspendedAt",
            u.suspension_deadline_at AS "suspensionDeadlineAt"
          FROM dealer_applications da
          JOIN "user" u ON da.user_id = u.id
          ${whereClause}
          ORDER BY da.submitted_at DESC`,
    );

    return result.rows as DealerRow[];
  }

  async getDealer(id: string): Promise<DealerRow> {
    const result = await this.db.execute(
      sql`SELECT
            da.id,
            da.user_id         AS "userId",
            da.business_name   AS "businessName",
            da.business_city   AS "businessCity",
            da.address_formatted AS "addressFormatted",
            da.address_place_id  AS "addressPlaceId",
            da.status,
            da.submitted_at    AS "submittedAt",
            da.updated_at      AS "updatedAt",
            u.name             AS "userName",
            u.email            AS "userEmail",
            u.phone            AS "userPhone",
            u."createdAt"      AS "userCreatedAt",
            u.subscription_status  AS "subscriptionStatus",
            u.free_access_enabled  AS "freeAccessEnabled",
            u.free_access_note     AS "freeAccessNote",
            u.suspended_at         AS "suspendedAt",
            u.suspension_deadline_at AS "suspensionDeadlineAt"
          FROM dealer_applications da
          JOIN "user" u ON da.user_id = u.id
          WHERE da.id = ${id}
          LIMIT 1`,
    );

    const row = result.rows[0] as DealerRow | undefined;
    if (!row) throw new NotFoundException('Dealer application not found');
    return row;
  }

  async approve(id: string): Promise<void> {
    const dealer = await this.getDealer(id);
    if (dealer.status !== 'pending') {
      throw new BadRequestException(`Application is already ${dealer.status}`);
    }

    await this.db.execute(
      sql`UPDATE dealer_applications SET status = 'approved', updated_at = now() WHERE id = ${id}`,
    );
    await this.db.execute(
      sql`UPDATE "user" SET role = 'dealer', subscription_status = 'none' WHERE id = ${dealer.userId}`,
    );

    const signinUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:3000'}/signin`;
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM ?? 'noreply@luvore.com',
        to: dealer.userEmail,
        subject: "You're approved — welcome to Luvore",
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5;max-width:560px;width:100%;">

        <!-- Header -->
        <tr>
          <td style="background:#111023;padding:28px 40px;text-align:center;">
            <span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">Luvore</span>
          </td>
        </tr>

        <!-- Green accent bar -->
        <tr><td style="height:4px;background:#00DCAB;"></td></tr>

        <!-- Body -->
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#070707;">
              Your application is approved! 🎉
            </p>
            <p style="margin:0 0 24px;font-size:15px;color:#707070;line-height:1.6;">
              Hi ${dealer.userName}, great news — your dealer application for
              <strong style="color:#070707;">${dealer.businessName}</strong>
              has been approved. Your account is now fully active.
            </p>

            <!-- Feature list -->
            <table cellpadding="0" cellspacing="0" style="margin:0 0 32px;width:100%;">
              ${[
                'Browse and bid on watches from verified sellers',
                'Access live and upcoming auctions',
                'Manage your bids from your dealer dashboard',
              ]
                .map(
                  (item) => `<tr>
                  <td style="padding:6px 0;">
                    <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#00DCAB;margin-right:10px;vertical-align:middle;"></span>
                    <span style="font-size:14px;color:#404040;vertical-align:middle;">${item}</span>
                  </td>
                </tr>`,
                )
                .join('')}
            </table>

            <!-- CTA -->
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="border-radius:8px;background:#00DCAB;">
                  <a href="${signinUrl}"
                     style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#070707;text-decoration:none;border-radius:8px;">
                    Sign in to your dashboard
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:28px 0 0;font-size:13px;color:#a0a0a0;">
              If the button doesn't work, copy this link:<br>
              <a href="${signinUrl}" style="color:#00DCAB;word-break:break-all;">${signinUrl}</a>
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="padding:20px 40px;border-top:1px solid #f0f0f0;text-align:center;">
            <p style="margin:0;font-size:12px;color:#b0b0b0;">
              © ${new Date().getFullYear()} Luvore. All rights reserved.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`,
      });
    } catch (err) {
      console.error(
        '[AdminService] Failed to send approval email to',
        dealer.userEmail,
        err,
      );
    }
  }

  async reject(id: string): Promise<void> {
    const dealer = await this.getDealer(id);
    if (dealer.status !== 'pending') {
      throw new BadRequestException(`Application is already ${dealer.status}`);
    }

    await this.db.execute(
      sql`UPDATE dealer_applications SET status = 'rejected', updated_at = now() WHERE id = ${id}`,
    );
    await this.db.execute(
      sql`UPDATE "user" SET role = 'dealer_rejected' WHERE id = ${dealer.userId}`,
    );

    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM ?? 'noreply@luvore.com',
        to: dealer.userEmail,
        subject: 'Update on your application',
        html: `<!DOCTYPE html>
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
            <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#070707;">
              Update on your application
            </p>
            <p style="margin:0 0 18px;font-size:15px;color:#707070;line-height:1.6;">
              Hi ${dealer.userName}, thanks for applying to Luvore as a dealer
              for <strong style="color:#070707;">${dealer.businessName}</strong>.
            </p>
            <p style="margin:0 0 18px;font-size:15px;color:#707070;line-height:1.6;">
              We currently have a backlog of dealer applications and limited
              capacity. A member of our team will reach out if space opens up.
            </p>
            <p style="margin:0 0 6px;font-size:15px;color:#707070;line-height:1.6;">
              If you'd like to discuss your application in the meantime, contact
              us at
              <a href="mailto:support@luvore.com" style="color:#00DCAB;">support@luvore.com</a>.
            </p>
            <p style="margin:20px 0 0;font-size:14px;color:#707070;line-height:1.6;">
              The Luvore Team
            </p>
          </td>
        </tr>

        <tr>
          <td style="padding:20px 40px;border-top:1px solid #f0f0f0;text-align:center;">
            <p style="margin:0;font-size:12px;color:#b0b0b0;">
              © ${new Date().getFullYear()} Luvore. All rights reserved.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`,
      });
    } catch (err) {
      console.error(
        '[AdminService] Failed to send rejection email to',
        dealer.userEmail,
        err,
      );
    }
  }

  async suspendDealer(dealerApplicationId: string): Promise<void> {
    const dealer = await this.getDealer(dealerApplicationId);
    if (dealer.status !== 'approved') {
      throw new BadRequestException('Only approved dealers can be suspended');
    }
    if (dealer.suspendedAt) {
      throw new BadRequestException('Dealer is already suspended');
    }

    const graceHours = await this.platformSettings.getNumber(
      'suspension_grace_hours',
      24,
    );
    const deadlineAt = new Date(Date.now() + graceHours * 60 * 60 * 1000);
    const dealerId = dealer.userId;

    await this.db.execute(
      sql`UPDATE "user"
          SET suspended_at = now(),
              suspension_deadline_at = ${deadlineAt.toISOString()},
              role = 'dealer_suspended'
          WHERE id = ${dealerId}`,
    );

    await this.db.execute(
      sql`DELETE FROM session WHERE "userId" = ${dealerId}`,
    );

    await this.db.execute(
      sql`INSERT INTO user_suspensions (user_id, admin_id, suspended_at, suspension_deadline_at)
          VALUES (${dealerId}, 'admin', now(), ${deadlineAt.toISOString()})`,
    );

    // Freeze active dealer-to-dealer auctions posted by this dealer
    const frozenAuctions = await this.db.execute(
      sql`UPDATE auctions
          SET status = 'frozen', updated_at = now()
          WHERE seller_id = ${dealerId} AND status = 'active'
          RETURNING id, brand, model`,
    );

    for (const row of frozenAuctions.rows) {
      const auction = row as { id: string; brand: string; model: string };

      await this.db.execute(
        sql`INSERT INTO auction_events (auction_id, event, actor, description)
            VALUES (${auction.id}, 'frozen', 'system',
                    'Auction frozen — account under review.')`,
      );

      const bidders = await this.db.execute(
        sql`SELECT DISTINCT dealer_id FROM bids
            WHERE auction_id = ${auction.id} AND status IN ('active', 'accepted')`,
      );
      for (const b of bidders.rows) {
        const bidderId = (b as { dealer_id: string }).dealer_id;
        await this.createNotificationAndEmit(
          bidderId,
          'auction_frozen',
          `${auction.brand} ${auction.model} auction paused — the other party is under review. We'll update you within ${graceHours} hours.`,
          { auctionId: auction.id, link: `/dealer/auctions/${auction.id}` },
        );
      }
    }

    // Freeze active bids placed by this dealer on other auctions
    const frozenBids = await this.db.execute(
      sql`UPDATE bids
          SET status = 'frozen'
          WHERE dealer_id = ${dealerId} AND status = 'active'
          RETURNING id, auction_id`,
    );

    for (const row of frozenBids.rows) {
      const bid = row as { id: string; auction_id: string };
      const aucRows = await this.db.execute(
        sql`SELECT seller_id, brand, model, id, audience FROM auctions WHERE id = ${bid.auction_id} LIMIT 1`,
      );
      if (aucRows.rows.length > 0) {
        const auc = aucRows.rows[0] as {
          seller_id: string;
          brand: string;
          model: string;
          id: string;
          audience: string;
        };
        await this.createNotificationAndEmit(
          auc.seller_id,
          'bid_frozen',
          `A bid on your ${auc.brand} ${auc.model} is paused — the bidding party is under review. We'll update you within ${graceHours} hours.`,
          {
            auctionId: auc.id,
            bidId: bid.id,
            link: auctionOwnerLink(auc),
          },
        );
      }
    }

    // Freeze active transactions this dealer is party to, preserving pre-freeze status
    const frozenTxs = await this.db.execute(
      sql`UPDATE transactions t
          SET frozen_from_status = t.status, status = 'frozen', updated_at = now()
          FROM auctions a
          WHERE t.auction_id = a.id
            AND (t.seller_id = ${dealerId} OR t.dealer_id = ${dealerId})
            AND t.status NOT IN ('completed', 'cancelled', 'frozen')
          RETURNING t.id, t.seller_id, t.dealer_id, a.audience, a.brand, a.model`,
    );

    for (const row of frozenTxs.rows) {
      const tx = row as {
        id: string;
        seller_id: string;
        dealer_id: string;
        audience: string;
        brand: string;
        model: string;
      };

      await this.db.execute(
        sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
            VALUES (${tx.id}, 'frozen', 'system',
                    'Transaction frozen — one party is under review.')`,
      );

      const counterPartyId =
        tx.seller_id === dealerId ? tx.dealer_id : tx.seller_id;
      const link = txLinkFor(tx, counterPartyId);

      await this.createNotificationAndEmit(
        counterPartyId,
        'transaction_frozen',
        `${tx.brand} ${tx.model} transaction paused — the other party is under review. We'll update you within ${graceHours} hours.`,
        { transactionId: tx.id, link },
      );
    }
  }

  async unsuspendDealer(dealerApplicationId: string): Promise<void> {
    const dealer = await this.getDealer(dealerApplicationId);
    if (!dealer.suspendedAt) {
      throw new BadRequestException('Dealer is not suspended');
    }

    const dealerId = dealer.userId;

    await this.db.execute(
      sql`UPDATE "user"
          SET suspended_at = NULL,
              suspension_deadline_at = NULL,
              role = 'dealer'
          WHERE id = ${dealerId}`,
    );

    await this.db.execute(
      sql`UPDATE user_suspensions
          SET lifted_at = now(), outcome = 'reversed'
          WHERE user_id = ${dealerId} AND outcome IS NULL`,
    );

    // Restore frozen auctions, extending endsAt by the frozen duration
    const suspendedAt = new Date(dealer.suspendedAt).toISOString();
    const restoredAuctions = await this.db.execute(
      sql`UPDATE auctions
          SET status = 'active',
              ends_at = ends_at + (now() - ${suspendedAt}::timestamptz),
              updated_at = now()
          WHERE seller_id = ${dealerId} AND status = 'frozen'
          RETURNING id, brand, model`,
    );

    for (const row of restoredAuctions.rows) {
      const auction = row as { id: string; brand: string; model: string };

      await this.db.execute(
        sql`INSERT INTO auction_events (auction_id, event, actor, description)
            VALUES (${auction.id}, 'resumed', 'system',
                    'Auction resumed — suspension lifted.')`,
      );

      const bidders = await this.db.execute(
        sql`SELECT DISTINCT dealer_id FROM bids
            WHERE auction_id = ${auction.id} AND status IN ('active', 'accepted')`,
      );
      for (const b of bidders.rows) {
        const bidderId = (b as { dealer_id: string }).dealer_id;
        await this.createNotificationAndEmit(
          bidderId,
          'activity_resumed',
          `${auction.brand} ${auction.model} auction is live again — bidding has resumed.`,
          { auctionId: auction.id, link: `/dealer/auctions/${auction.id}` },
        );
      }
    }

    // Restore frozen bids
    const restoredBids = await this.db.execute(
      sql`UPDATE bids SET status = 'active'
          WHERE dealer_id = ${dealerId} AND status = 'frozen'
          RETURNING id, auction_id`,
    );

    for (const row of restoredBids.rows) {
      const bid = row as { id: string; auction_id: string };
      const aucRows = await this.db.execute(
        sql`SELECT seller_id, brand, model, id, audience FROM auctions WHERE id = ${bid.auction_id} LIMIT 1`,
      );
      if (aucRows.rows.length === 0) continue;
      const auc = aucRows.rows[0] as {
        seller_id: string;
        brand: string;
        model: string;
        id: string;
        audience: string;
      };
      await this.createNotificationAndEmit(
        auc.seller_id,
        'activity_resumed',
        `A bid on your ${auc.brand} ${auc.model} is active again.`,
        {
          auctionId: auc.id,
          bidId: bid.id,
          link: auctionOwnerLink(auc),
        },
      );
    }

    // Restore frozen transactions to their pre-freeze status
    const restoredTxs = await this.db.execute(
      sql`UPDATE transactions t
          SET status = COALESCE(frozen_from_status, 'pending'),
              frozen_from_status = NULL,
              updated_at = now()
          FROM auctions a
          WHERE t.auction_id = a.id
            AND (t.seller_id = ${dealerId} OR t.dealer_id = ${dealerId})
            AND t.status = 'frozen'
          RETURNING t.id, t.seller_id, t.dealer_id, a.audience, a.brand, a.model`,
    );

    for (const row of restoredTxs.rows) {
      const tx = row as {
        id: string;
        seller_id: string;
        dealer_id: string;
        audience: string;
        brand: string;
        model: string;
      };

      await this.db.execute(
        sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
            VALUES (${tx.id}, 'resumed', 'system',
                    'Transaction resumed — suspension lifted.')`,
      );

      const counterPartyId =
        tx.seller_id === dealerId ? tx.dealer_id : tx.seller_id;
      const link = txLinkFor(tx, counterPartyId);

      await this.createNotificationAndEmit(
        counterPartyId,
        'activity_resumed',
        `${tx.brand} ${tx.model} transaction is back on track.`,
        { transactionId: tx.id, link },
      );
    }
  }

  private async createNotificationAndEmit(
    dealerId: string,
    type: string,
    message: string,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    await this.notifications.createAndEmit(dealerId, type, message, metadata);
  }

  async listSellers(): Promise<SellerRow[]> {
    const result = await this.db.execute(
      sql`SELECT
            u.id,
            u.name,
            u.email,
            u."createdAt"          AS "createdAt",
            u.suspended_at         AS "suspendedAt",
            u.suspension_deadline_at AS "suspensionDeadlineAt"
          FROM "user" u
          WHERE u.role = 'seller'
          ORDER BY u."createdAt" DESC`,
    );
    return result.rows as SellerRow[];
  }

  async getSellerById(userId: string): Promise<SellerRow> {
    const result = await this.db.execute(
      sql`SELECT
            u.id,
            u.name,
            u.email,
            u."createdAt"          AS "createdAt",
            u.suspended_at         AS "suspendedAt",
            u.suspension_deadline_at AS "suspensionDeadlineAt"
          FROM "user" u
          WHERE u.id = ${userId} AND u.role IN ('seller', 'seller_suspended')
          LIMIT 1`,
    );
    const row = result.rows[0] as SellerRow | undefined;
    if (!row) throw new NotFoundException('Seller not found');
    return row;
  }

  async suspendSeller(userId: string): Promise<void> {
    const seller = await this.getSellerById(userId);
    if (seller.suspendedAt) {
      throw new BadRequestException('Seller is already suspended');
    }

    const graceHours = await this.platformSettings.getNumber(
      'suspension_grace_hours',
      24,
    );
    const deadlineAt = new Date(Date.now() + graceHours * 60 * 60 * 1000);

    await this.db.execute(
      sql`UPDATE "user"
          SET suspended_at = now(),
              suspension_deadline_at = ${deadlineAt.toISOString()},
              role = 'seller_suspended'
          WHERE id = ${userId}`,
    );

    await this.db.execute(sql`DELETE FROM session WHERE "userId" = ${userId}`);

    await this.db.execute(
      sql`INSERT INTO user_suspensions (user_id, admin_id, suspended_at, suspension_deadline_at)
          VALUES (${userId}, 'admin', now(), ${deadlineAt.toISOString()})`,
    );

    // Freeze active auctions posted by this seller
    const frozenAuctions = await this.db.execute(
      sql`UPDATE auctions
          SET status = 'frozen', updated_at = now()
          WHERE seller_id = ${userId}
            AND status = 'active'
            AND audience = 'public'
          RETURNING id, brand, model`,
    );

    for (const row of frozenAuctions.rows) {
      const auction = row as { id: string; brand: string; model: string };

      await this.db.execute(
        sql`INSERT INTO auction_events (auction_id, event, actor, description)
            VALUES (${auction.id}, 'frozen', 'system',
                    'Auction frozen — account under review.')`,
      );

      const bidders = await this.db.execute(
        sql`SELECT DISTINCT dealer_id FROM bids
            WHERE auction_id = ${auction.id} AND status IN ('active', 'accepted')`,
      );
      for (const b of bidders.rows) {
        const bidderId = (b as { dealer_id: string }).dealer_id;
        await this.createNotificationAndEmit(
          bidderId,
          'auction_frozen',
          `${auction.brand} ${auction.model} auction paused — the other party is under review. We'll update you within ${graceHours} hours.`,
          { auctionId: auction.id, link: `/dealer/auctions/${auction.id}` },
        );
      }
    }

    // Freeze active transactions this seller is party to
    const frozenTxs = await this.db.execute(
      sql`UPDATE transactions
          SET frozen_from_status = status, status = 'frozen', updated_at = now()
          WHERE seller_id = ${userId}
            AND status NOT IN ('completed', 'cancelled', 'frozen')
          RETURNING id, seller_id, dealer_id`,
    );

    for (const row of frozenTxs.rows) {
      const tx = row as { id: string; seller_id: string; dealer_id: string };

      await this.db.execute(
        sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
            VALUES (${tx.id}, 'frozen', 'system',
                    'Transaction frozen — one party is under review.')`,
      );

      const infoRows = await this.db.execute(
        sql`SELECT a.brand, a.model
            FROM transactions t
            JOIN auctions a ON t.auction_id = a.id
            WHERE t.id = ${tx.id}
            LIMIT 1`,
      );
      const info = infoRows.rows[0] as
        | { brand: string; model: string }
        | undefined;
      if (!info) continue;

      const link = `/dealer/transactions/${tx.id}`;
      await this.createNotificationAndEmit(
        tx.dealer_id,
        'transaction_frozen',
        `${info.brand} ${info.model} transaction paused — the other party is under review. We'll update you within ${graceHours} hours.`,
        { transactionId: tx.id, link },
      );
    }
  }

  async unsuspendSeller(userId: string): Promise<void> {
    const seller = await this.getSellerById(userId);
    if (!seller.suspendedAt) {
      throw new BadRequestException('Seller is not suspended');
    }

    const suspendedAt = new Date(seller.suspendedAt).toISOString();

    await this.db.execute(
      sql`UPDATE "user"
          SET suspended_at = NULL,
              suspension_deadline_at = NULL,
              role = 'seller'
          WHERE id = ${userId}`,
    );

    await this.db.execute(
      sql`UPDATE user_suspensions
          SET lifted_at = now(), outcome = 'reversed'
          WHERE user_id = ${userId} AND outcome IS NULL`,
    );

    const restoredAuctions = await this.db.execute(
      sql`UPDATE auctions
          SET status = 'active',
              ends_at = ends_at + (now() - ${suspendedAt}::timestamptz),
              updated_at = now()
          WHERE seller_id = ${userId} AND status = 'frozen'
          RETURNING id, brand, model`,
    );

    for (const row of restoredAuctions.rows) {
      const auction = row as { id: string; brand: string; model: string };

      await this.db.execute(
        sql`INSERT INTO auction_events (auction_id, event, actor, description)
            VALUES (${auction.id}, 'resumed', 'system',
                    'Auction resumed — suspension lifted.')`,
      );

      const bidders = await this.db.execute(
        sql`SELECT DISTINCT dealer_id FROM bids
            WHERE auction_id = ${auction.id} AND status IN ('active', 'accepted')`,
      );
      for (const b of bidders.rows) {
        const bidderId = (b as { dealer_id: string }).dealer_id;
        await this.createNotificationAndEmit(
          bidderId,
          'activity_resumed',
          `${auction.brand} ${auction.model} auction is live again — bidding has resumed.`,
          { auctionId: auction.id, link: `/dealer/auctions/${auction.id}` },
        );
      }
    }

    const restoredTxs = await this.db.execute(
      sql`UPDATE transactions
          SET status = COALESCE(frozen_from_status, 'pending'),
              frozen_from_status = NULL,
              updated_at = now()
          WHERE seller_id = ${userId} AND status = 'frozen'
          RETURNING id, seller_id, dealer_id`,
    );

    for (const row of restoredTxs.rows) {
      const tx = row as { id: string; seller_id: string; dealer_id: string };

      await this.db.execute(
        sql`INSERT INTO transaction_events (transaction_id, event, actor, description)
            VALUES (${tx.id}, 'resumed', 'system',
                    'Transaction resumed — suspension lifted.')`,
      );

      const infoRows = await this.db.execute(
        sql`SELECT a.brand, a.model
            FROM transactions t
            JOIN auctions a ON t.auction_id = a.id
            WHERE t.id = ${tx.id}
            LIMIT 1`,
      );
      const info = infoRows.rows[0] as
        | { brand: string; model: string }
        | undefined;
      if (!info) continue;

      await this.createNotificationAndEmit(
        tx.dealer_id,
        'activity_resumed',
        `${info.brand} ${info.model} transaction is back on track.`,
        { transactionId: tx.id, link: `/dealer/transactions/${tx.id}` },
      );
    }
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

    await this.createNotificationAndEmit(
      tx.sellerId,
      'transaction_cancelled',
      notifMessage,
      { transactionId: id, link: sellerLink },
    );
    await this.createNotificationAndEmit(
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
          '[AdminService] Failed to send cancellation email to',
          email,
          err,
        );
      }
    }
  }

  async getSettings(): Promise<Record<string, string>> {
    return this.platformSettings.listAll();
  }

  getSettingsSchema() {
    return SETTINGS_REGISTRY;
  }

  async setSetting(key: string, value: string): Promise<void> {
    if (!SETTINGS_REGISTRY.some((s) => s.key === key)) {
      throw new BadRequestException(`Unknown setting key: ${key}`);
    }
    const def = SETTINGS_REGISTRY.find((s) => s.key === key)!;
    const n = Number(value);
    if (Number.isNaN(n)) {
      throw new BadRequestException(`Value for ${key} must be numeric`);
    }
    if (n < def.min || n > def.max) {
      throw new BadRequestException(
        `Value for ${key} must be between ${def.min} and ${def.max}`,
      );
    }
    await this.platformSettings.set(key, value);
  }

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

    const filterClause = filters.reduce(
      (acc, f) => sql`${acc} ${f}`,
      sql``,
    );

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

  async getDispute(disputeId: string, requestingAdminId: string): Promise<unknown> {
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

  async setFreeAccess(
    id: string,
    enabled: boolean,
    note: string | null,
  ): Promise<void> {
    const dealer = await this.getDealer(id);
    if (dealer.status !== 'approved') {
      throw new BadRequestException(
        'Free access can only be set on approved dealers.',
      );
    }
    await this.db.execute(
      sql`UPDATE "user"
          SET free_access_enabled = ${enabled},
              free_access_note    = ${note}
          WHERE id = ${dealer.userId}`,
    );
  }
}

// D2D transactions: both parties are dealers regardless of seller_id/dealer_id columns.
// Public auctions: seller_id is a seller, dealer_id is a dealer.
function txLinkFor(
  tx: { id: string; seller_id: string; audience: string },
  recipientId: string,
): string {
  if (tx.audience === 'dealers') return `/dealer/transactions/${tx.id}`;
  return recipientId === tx.seller_id
    ? `/seller/transactions/${tx.id}`
    : `/dealer/transactions/${tx.id}`;
}

// Link to the auction owner's view of their listing.
// D2D auctions: owner is a dealer; public auctions: owner is a seller.
function auctionOwnerLink(auc: { id: string; audience: string }): string {
  return auc.audience === 'dealers'
    ? `/dealer/auctions/${auc.id}`
    : `/seller/listings/${auc.id}`;
}
