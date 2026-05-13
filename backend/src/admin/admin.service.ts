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
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';

type DealerRow = {
  id: string;
  userId: string;
  businessName: string;
  businessCity: string;
  addressFormatted: string;
  addressPlaceId: string;
  verificationDocuments: string[];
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
};

@Injectable()
export class AdminService {
  private transporter: nodemailer.Transporter;

  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private platformSettings: PlatformSettingsService,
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
        : sql`WHERE 1=1`;

    const result = await this.db.execute(
      sql`SELECT
            da.id,
            da.user_id         AS "userId",
            da.business_name   AS "businessName",
            da.business_city   AS "businessCity",
            da.address_formatted AS "addressFormatted",
            da.address_place_id  AS "addressPlaceId",
            da.verification_documents AS "verificationDocuments",
            da.status,
            da.submitted_at    AS "submittedAt",
            da.updated_at      AS "updatedAt",
            u.name             AS "userName",
            u.email            AS "userEmail",
            u.phone            AS "userPhone",
            u."createdAt"      AS "userCreatedAt",
            u.subscription_status  AS "subscriptionStatus",
            u.free_access_enabled  AS "freeAccessEnabled",
            u.free_access_note     AS "freeAccessNote"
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
            da.verification_documents AS "verificationDocuments",
            da.status,
            da.submitted_at    AS "submittedAt",
            da.updated_at      AS "updatedAt",
            u.name             AS "userName",
            u.email            AS "userEmail",
            u.phone            AS "userPhone",
            u."createdAt"      AS "userCreatedAt",
            u.subscription_status  AS "subscriptionStatus",
            u.free_access_enabled  AS "freeAccessEnabled",
            u.free_access_note     AS "freeAccessNote"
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
        subject: 'Update on your Luvore dealer application',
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
              Your application was not approved
            </p>
            <p style="margin:0 0 18px;font-size:15px;color:#707070;line-height:1.6;">
              Hi ${dealer.userName}, after reviewing your application for
              <strong style="color:#070707;">${dealer.businessName}</strong>,
              we are unable to approve your dealer account at this time.
            </p>
            <p style="margin:0 0 6px;font-size:15px;color:#707070;line-height:1.6;">
              If you believe this may be an error, please contact support at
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

  async getSettings(): Promise<Record<string, string>> {
    return this.platformSettings.listAll();
  }

  async setSetting(key: string, value: string): Promise<void> {
    await this.platformSettings.set(key, value);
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
