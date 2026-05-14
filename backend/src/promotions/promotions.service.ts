import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { and, eq, isNull, lte, sql } from 'drizzle-orm';
import * as nodemailer from 'nodemailer';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { MessagesGateway } from '../messages/messages.gateway';
import {
  dealerNotificationsTable,
  listingFeePromotionsTable,
} from '../database/schema';

export type PromoStatus = 'upcoming' | 'live' | 'ended';

export type PromoRow = {
  id: string;
  name: string;
  discountPercent: number;
  windowStart: Date;
  windowEnd: Date;
  notificationMessage: string;
  emailEnabled: boolean;
  notificationSentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  status: PromoStatus;
};

export type ActivePromo = {
  id: string;
  name: string;
  discountPercent: number;
};

function promoStatus(windowStart: Date, windowEnd: Date): PromoStatus {
  const now = new Date();
  if (now < windowStart) return 'upcoming';
  if (now > windowEnd) return 'ended';
  return 'live';
}

@Injectable()
export class PromotionsService {
  private transporter: nodemailer.Transporter;

  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private gateway: MessagesGateway,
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

  async listPromos(): Promise<PromoRow[]> {
    const rows = await this.db
      .select()
      .from(listingFeePromotionsTable)
      .orderBy(listingFeePromotionsTable.windowStart);

    return rows.map((r) => ({
      ...r,
      status: promoStatus(r.windowStart, r.windowEnd),
    }));
  }

  async getPromo(id: string): Promise<PromoRow> {
    const [row] = await this.db
      .select()
      .from(listingFeePromotionsTable)
      .where(eq(listingFeePromotionsTable.id, id))
      .limit(1);

    if (!row) throw new NotFoundException('Promotion not found');
    return { ...row, status: promoStatus(row.windowStart, row.windowEnd) };
  }

  private async assertNoOverlap(
    windowStart: Date,
    windowEnd: Date,
    excludeId?: string,
  ): Promise<void> {
    const overlap = await this.db.execute(
      sql`SELECT id FROM listing_fee_promotions
          WHERE window_end > ${windowStart}
            AND window_start < ${windowEnd}
            ${excludeId ? sql`AND id != ${excludeId}` : sql``}
          LIMIT 1`,
    );
    if (overlap.rows.length > 0) {
      throw new BadRequestException(
        'Another promotion overlaps this window. Adjust the dates.',
      );
    }
  }

  async createPromo(dto: {
    name: string;
    discountPercent: number;
    windowStart: Date;
    windowEnd: Date;
    notificationMessage: string;
    emailEnabled: boolean;
  }): Promise<PromoRow> {
    if (dto.discountPercent < 1 || dto.discountPercent > 100) {
      throw new BadRequestException('discountPercent must be 1–100');
    }
    if (dto.windowEnd <= dto.windowStart) {
      throw new BadRequestException('windowEnd must be after windowStart');
    }
    await this.assertNoOverlap(dto.windowStart, dto.windowEnd);

    const [row] = await this.db
      .insert(listingFeePromotionsTable)
      .values({
        name: dto.name,
        discountPercent: dto.discountPercent,
        windowStart: dto.windowStart,
        windowEnd: dto.windowEnd,
        notificationMessage: dto.notificationMessage,
        emailEnabled: dto.emailEnabled,
      })
      .returning();

    return { ...row, status: promoStatus(row.windowStart, row.windowEnd) };
  }

  async updatePromo(
    id: string,
    dto: Partial<{
      name: string;
      discountPercent: number;
      windowStart: Date;
      windowEnd: Date;
      notificationMessage: string;
      emailEnabled: boolean;
    }>,
  ): Promise<PromoRow> {
    const existing = await this.getPromo(id);

    if (existing.status === 'ended') {
      throw new BadRequestException('Cannot edit an ended promotion');
    }

    if (existing.status === 'live') {
      // Live promos: only windowEnd can be changed
      const allowedKeys = new Set(['windowEnd']);
      const providedKeys = Object.entries(dto)
        .filter(([, v]) => v !== undefined)
        .map(([k]) => k);
      const badKey = providedKeys.find((k) => !allowedKeys.has(k));
      if (badKey) {
        throw new BadRequestException(
          'Only windowEnd can be edited on a live promotion',
        );
      }
      if (dto.windowEnd && dto.windowEnd <= new Date()) {
        throw new BadRequestException('windowEnd must be in the future');
      }
    }

    if (dto.discountPercent !== undefined) {
      if (dto.discountPercent < 1 || dto.discountPercent > 100) {
        throw new BadRequestException('discountPercent must be 1–100');
      }
    }

    const windowStart = dto.windowStart ?? existing.windowStart;
    const windowEnd = dto.windowEnd ?? existing.windowEnd;
    if (windowEnd <= windowStart) {
      throw new BadRequestException('windowEnd must be after windowStart');
    }
    await this.assertNoOverlap(windowStart, windowEnd, id);

    const [row] = await this.db
      .update(listingFeePromotionsTable)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(listingFeePromotionsTable.id, id))
      .returning();

    return { ...row, status: promoStatus(row.windowStart, row.windowEnd) };
  }

  async deletePromo(id: string): Promise<void> {
    const existing = await this.getPromo(id);

    if (existing.status !== 'upcoming') {
      throw new BadRequestException(
        'Only upcoming promotions can be deleted. End a live promo by setting windowEnd to now.',
      );
    }

    await this.db
      .delete(listingFeePromotionsTable)
      .where(eq(listingFeePromotionsTable.id, id));
  }

  async getActivePromo(): Promise<ActivePromo | null> {
    const now = new Date();
    const [row] = await this.db
      .select({
        id: listingFeePromotionsTable.id,
        name: listingFeePromotionsTable.name,
        discountPercent: listingFeePromotionsTable.discountPercent,
      })
      .from(listingFeePromotionsTable)
      .where(
        and(
          lte(listingFeePromotionsTable.windowStart, now),
          sql`${listingFeePromotionsTable.windowEnd} > now()`,
        ),
      )
      .limit(1);

    return row ?? null;
  }

  applyDiscount(basePence: number, discountPercent: number): number {
    return Math.round(basePence * (1 - discountPercent / 100));
  }

  // ─── Scheduled notification dispatch ─────────────────────────────────────

  @Cron(CronExpression.EVERY_MINUTE)
  async checkAndSendNotifications(): Promise<void> {
    const now = new Date();

    // Find promos that have started but haven't sent notifications yet
    const promos = await this.db
      .select()
      .from(listingFeePromotionsTable)
      .where(
        and(
          lte(listingFeePromotionsTable.windowStart, now),
          isNull(listingFeePromotionsTable.notificationSentAt),
        ),
      );

    for (const promo of promos) {
      try {
        await this.sendPromoNotifications(promo);
        await this.db
          .update(listingFeePromotionsTable)
          .set({ notificationSentAt: now, updatedAt: now })
          .where(eq(listingFeePromotionsTable.id, promo.id));
      } catch (err) {
        console.error(
          '[PromotionsService] Failed to send notifications for promo',
          promo.id,
          err,
        );
      }
    }
  }

  private async sendPromoNotifications(
    promo: typeof listingFeePromotionsTable.$inferSelect,
  ): Promise<void> {
    // All active dealers: subscribed or free-access
    const dealers = await this.db.execute(
      sql`SELECT u.id, u.email, u.name
          FROM "user" u
          WHERE u.role = 'dealer'
            AND (u.subscription_status = 'active' OR u.free_access_enabled = true)`,
    );

    const rows = dealers.rows as {
      id: string;
      email: string;
      name: string;
    }[];

    // In-app: insert dealer_notifications and push count via WebSocket
    if (rows.length > 0) {
      await this.db.insert(dealerNotificationsTable).values(
        rows.map((d) => ({
          dealerId: d.id,
          type: 'promo_discount',
          message: promo.notificationMessage,
          metadata: {
            promoId: promo.id,
            promoName: promo.name,
            discountPercent: promo.discountPercent,
          },
        })),
      );

      // Push updated unread count to each dealer's socket room
      for (const dealer of rows) {
        const [{ count }] = await this.db
          .select({ count: sql<number>`count(*)::int` })
          .from(dealerNotificationsTable)
          .where(
            and(
              eq(dealerNotificationsTable.dealerId, dealer.id),
              eq(dealerNotificationsTable.read, false),
            ),
          )
          .limit(1);
        this.gateway.emitNotificationCount(dealer.id, count ?? 0);
      }
    }

    // Email (if enabled)
    if (promo.emailEnabled) {
      const discountLabel =
        promo.discountPercent === 100
          ? 'free listing'
          : `${promo.discountPercent}% off listing fee`;

      for (const dealer of rows) {
        try {
          await this.transporter.sendMail({
            from: process.env.SMTP_FROM ?? 'noreply@luvore.com',
            to: dealer.email,
            subject: `Luvore promo: ${promo.name}`,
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
            <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#070707;">${promo.name}</p>
            <p style="margin:0 0 20px;font-size:15px;color:#707070;line-height:1.6;">
              Hi ${dealer.name}, you have a <strong style="color:#070707;">${discountLabel}</strong>
              on dealer-to-dealer listings. This promotion is live now — list your next watch today.
            </p>
            <p style="margin:0 0 20px;font-size:15px;color:#404040;line-height:1.6;">${promo.notificationMessage}</p>
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="border-radius:8px;background:#00DCAB;">
                  <a href="${process.env.FRONTEND_URL ?? 'http://localhost:3000'}/dealer/listings/new"
                     style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#070707;text-decoration:none;border-radius:8px;">
                    List a watch
                  </a>
                </td>
              </tr>
            </table>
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
            '[PromotionsService] Email failed for dealer',
            dealer.id,
            err,
          );
        }
      }
    }
  }

  // ─── Dealer notifications ────────────────────────────────────────────────

  async getDealerNotifications(dealerId: string) {
    return this.db
      .select({
        id: dealerNotificationsTable.id,
        type: dealerNotificationsTable.type,
        message: dealerNotificationsTable.message,
        metadata: dealerNotificationsTable.metadata,
        read: dealerNotificationsTable.read,
        createdAt: dealerNotificationsTable.createdAt,
      })
      .from(dealerNotificationsTable)
      .where(eq(dealerNotificationsTable.dealerId, dealerId))
      .orderBy(sql`${dealerNotificationsTable.createdAt} DESC`);
  }

  async markNotificationRead(id: string, dealerId: string): Promise<void> {
    const [row] = await this.db
      .select({ id: dealerNotificationsTable.id })
      .from(dealerNotificationsTable)
      .where(
        and(
          eq(dealerNotificationsTable.id, id),
          eq(dealerNotificationsTable.dealerId, dealerId),
        ),
      )
      .limit(1);

    if (!row) throw new NotFoundException('Notification not found');

    await this.db
      .update(dealerNotificationsTable)
      .set({ read: true })
      .where(eq(dealerNotificationsTable.id, id));

    const count = await this.unreadNotificationCount(dealerId);
    this.gateway.emitNotificationCount(dealerId, count);
  }

  async markAllNotificationsRead(dealerId: string): Promise<void> {
    await this.db
      .update(dealerNotificationsTable)
      .set({ read: true })
      .where(
        and(
          eq(dealerNotificationsTable.dealerId, dealerId),
          eq(dealerNotificationsTable.read, false),
        ),
      );

    this.gateway.emitNotificationCount(dealerId, 0);
  }

  async unreadNotificationCount(dealerId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealerNotificationsTable)
      .where(
        and(
          eq(dealerNotificationsTable.dealerId, dealerId),
          eq(dealerNotificationsTable.read, false),
        ),
      )
      .limit(1);

    return row?.count ?? 0;
  }
}
