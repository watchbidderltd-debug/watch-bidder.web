import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { MailService } from '../mail/mail.service';
import { CreateSupportRequestDto } from './dto/create-support-request.dto';

// Escapes user-supplied text before it lands in the HTML email body, so a
// message containing angle brackets can't inject markup.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

@Injectable()
export class SupportService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private readonly mail: MailService,
  ) {}

  // Routes a support request to the platform inbox. The requester's identity and
  // role are read from the session-derived user id, never from the client. Email
  // send errors surface to the caller so the user sees an accurate error state.
  async submit(
    userId: string,
    dto: CreateSupportRequestDto,
  ): Promise<{ ok: true }> {
    // `email` and `role` are Better-Auth-managed columns not declared in
    // schema.ts, so read them raw alongside the name.
    const result = await this.db.execute(
      sql`SELECT name, email, role FROM "user" WHERE id = ${userId} LIMIT 1`,
    );
    const row = result.rows[0] as
      | { name: string | null; email: string | null; role: string | null }
      | undefined;
    if (!row) throw new NotFoundException('User not found');

    const name = row.name?.trim() || 'Unknown';
    const email = row.email ?? 'unknown';
    const role = row.role ?? 'user';

    const to = process.env.SUPPORT_EMAIL ?? 'info@watch-bidder.com';

    await this.mail.sendMail({
      to,
      replyTo: row.email ?? undefined,
      subject: `[Support: ${dto.category}] from ${name} (${role})`,
      html: renderSupportEmail({
        name,
        email,
        role,
        userId,
        category: dto.category,
        message: dto.message,
      }),
    });

    return { ok: true };
  }
}

function renderSupportEmail(ctx: {
  name: string;
  email: string;
  role: string;
  userId: string;
  category: string;
  message: string;
}): string {
  const rows = [
    ['Name', ctx.name],
    ['Email', ctx.email],
    ['Role', ctx.role],
    ['User ID', ctx.userId],
    ['Category', ctx.category],
  ]
    .map(
      ([label, value]) =>
        `<tr><td style="padding:4px 16px 4px 0;color:#a0a0a0;font-size:13px;">${label}</td><td style="padding:4px 0;color:#111023;font-size:13px;font-weight:600;">${escapeHtml(
          value,
        )}</td></tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5;max-width:560px;width:100%;">
        <tr>
          <td style="background:#111023;padding:28px 40px;text-align:center;">
            <span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">Watch Bidder Support</span>
          </td>
        </tr>
        <tr><td style="height:4px;background:#00DCAB;"></td></tr>
        <tr>
          <td style="padding:32px 40px 24px;">
            <table cellpadding="0" cellspacing="0" style="margin-bottom:24px;">${rows}</table>
            <p style="margin:0;font-size:15px;color:#404040;line-height:1.6;white-space:pre-wrap;">${escapeHtml(
              ctx.message,
            )}</p>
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
</html>`;
}
