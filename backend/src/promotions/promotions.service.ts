import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { and, eq, gt, isNull, lte, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { listingFeePromotionsTable } from '../database/schema';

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
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private notifications: NotificationsService,
    private mail: MailService,
  ) {}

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

    // Pass 1 — in-app: deliver to any eligible dealer who hasn't received this
    // promo yet, for every promo that's currently live. The per-dealer
    // dedupeKey makes each (promo, dealer) at most once, so this can run every
    // minute safely: dealers whose send failed last time get filled on the next
    // pass, and a second backend sharing the DB can't double-send.
    const live = await this.db
      .select()
      .from(listingFeePromotionsTable)
      .where(
        and(
          lte(listingFeePromotionsTable.windowStart, now),
          gt(listingFeePromotionsTable.windowEnd, now),
        ),
      );

    for (const promo of live) {
      await this.deliverInAppNotifications(promo);
    }

    // Pass 2 — email: one blast per promo. Emails aren't dedupe-keyed (the key
    // only guards the notifications table, not the mail server), so guard them
    // with an atomic claim — flipping notificationSentAt inside the UPDATE ...
    // RETURNING takes a row lock, so only the first run / one backend sends.
    const claimed = await this.db
      .update(listingFeePromotionsTable)
      .set({ notificationSentAt: now, updatedAt: now })
      .where(
        and(
          lte(listingFeePromotionsTable.windowStart, now),
          isNull(listingFeePromotionsTable.notificationSentAt),
        ),
      )
      .returning();

    for (const promo of claimed) {
      if (!promo.emailEnabled) continue;
      try {
        await this.sendPromoEmails(promo);
      } catch (err) {
        console.error(
          '[PromotionsService] Failed to send promo emails',
          promo.id,
          err,
        );
      }
    }
  }

  // In-app notification + WebSocket push for every eligible dealer that hasn't
  // already received this promo. The NOT EXISTS anti-join on the dedupeKey
  // keeps repeated passes cheap and self-healing; createAndEmit's ON CONFLICT
  // is the real guard against doubles (across retries and backends).
  private async deliverInAppNotifications(
    promo: typeof listingFeePromotionsTable.$inferSelect,
  ): Promise<void> {
    const keyPrefix = `promo:${promo.id}:`;

    const dealers = await this.db.execute(
      sql`SELECT u.id
          FROM "user" u
          WHERE u.role = 'dealer'
            AND (u.subscription_status = 'active' OR u.free_access_enabled = true)
            AND NOT EXISTS (
              SELECT 1 FROM notifications n
              WHERE n.dedupe_key = ${keyPrefix} || u.id
            )`,
    );

    const rows = dealers.rows as { id: string }[];

    for (const dealer of rows) {
      try {
        await this.notifications.createAndEmit(
          dealer.id,
          'promo_discount',
          promo.notificationMessage,
          {
            promoId: promo.id,
            promoName: promo.name,
            discountPercent: promo.discountPercent,
          },
          `${keyPrefix}${dealer.id}`,
        );
      } catch (err) {
        console.error(
          '[PromotionsService] in-app notify failed',
          promo.id,
          dealer.id,
          err,
        );
      }
    }
  }

  private async sendPromoEmails(
    promo: typeof listingFeePromotionsTable.$inferSelect,
  ): Promise<void> {
    // All active dealers (subscribed or free-access) who haven't muted the
    // promotions email channel. An absent preference row means the default — on.
    const dealers = await this.db.execute(
      sql`SELECT u.id, u.email, u.name
          FROM "user" u
          WHERE u.role = 'dealer'
            AND (u.subscription_status = 'active' OR u.free_access_enabled = true)
            AND NOT EXISTS (
              SELECT 1 FROM notification_preferences np
              WHERE np.user_id = u.id
                AND np.category = 'promotions'
                AND np.channel = 'email'
                AND np.enabled = false
            )`,
    );

    const rows = dealers.rows as {
      id: string;
      email: string;
      name: string;
    }[];

    const discountLabel =
      promo.discountPercent === 100
        ? 'free listing'
        : `${promo.discountPercent}% off listing fee`;

    for (const dealer of rows) {
      try {
        await this.mail.sendMail({
          to: dealer.email,
          subject: `Watch Bidder promo: ${promo.name}`,
          html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5;max-width:560px;width:100%;">
        <tr>
          <td style="background:#111023;padding:28px 40px;text-align:center;">
            <span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">Watch Bidder</span>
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
              © ${new Date().getFullYear()} Watch Bidder. All rights reserved.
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
