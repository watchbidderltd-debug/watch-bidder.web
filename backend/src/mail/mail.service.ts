import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

// Per-type email subjects. The notification `message` already carries the
// human-readable per-event detail, so it becomes the email body; the subject is
// the only piece that needs a per-type line. Any type not listed falls back to
// a generic subject — a missing entry never blocks delivery.
const SUBJECTS: Record<string, string> = {
  bid_received: 'New bid on your listing',
  bid_accepted: 'Your bid was accepted',
  bid_lost: 'Your bid was not selected',
  auction_ending_soon: 'Your auction is ending soon',
  auction_ended: 'Your auction has ended',
  auction_closed: 'Your auction is closed',
  auction_frozen: 'Your auction is on hold',
  fulfilment_selected: 'Fulfilment method selected',
  payment_sent: 'Payment sent',
  payment_received: 'Payment received',
  shipment_shipped: 'Your watch has shipped',
  shipment_delivered: 'Your watch was delivered',
  verification_started: 'Verification has started',
  verification_auto_accepted: 'Verification auto-accepted',
  revised_price_proposed: 'A revised price was proposed',
  revised_price_accepted: 'Revised price accepted',
  revised_price_rejected: 'Revised price rejected',
  meetup_proposed: 'A meetup was proposed',
  meetup_accepted: 'Meetup accepted',
  meetup_declined: 'Meetup declined',
  transaction_completed: 'Transaction complete',
  transaction_cancelled: 'Transaction cancelled',
  transaction_frozen: 'Transaction on hold',
  bid_frozen: 'A bid is on hold',
  activity_cancelled: 'Activity cancelled',
  activity_resumed: 'Activity resumed',
  auction_owner_suspended: 'A seller account was suspended',
  counterparty_suspended: 'The other party was suspended',
  dispute_resolved: 'Your dispute has been resolved',
  message_received: 'You have a new message',
  promo_discount: 'A new listing offer from Watch Bidder',
  account_suspended: 'Your Watch Bidder account has been suspended',
};

@Injectable()
export class MailService {
  // The single transporter for the whole backend. Every service sends through
  // this instance — no per-service nodemailer construction.
  private transporter: nodemailer.Transporter;

  constructor() {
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

  // Raw send for callers with their own bespoke HTML (dealer approval, admin
  // cancellation, promotions). Delegates to the shared transporter.
  sendMail(options: nodemailer.SendMailOptions): Promise<unknown> {
    return this.transporter.sendMail({
      from: process.env.SMTP_FROM ?? 'noreply@watch-bidder.com',
      ...options,
    });
  }

  // Emails one notification. Fault-tolerant: a send failure is logged and
  // swallowed so the in-app notification and the triggering action still
  // succeed. `link` is the in-app relative path; it is made absolute here.
  async sendNotificationEmail(
    to: string,
    type: string,
    message: string,
    link?: string,
  ): Promise<void> {
    try {
      await this.sendMail({
        to,
        subject: SUBJECTS[type] ?? 'Update from Watch Bidder',
        html: renderNotificationEmail(message, link),
      });
    } catch (err) {
      console.error(
        '[MailService] Failed to send notification email to',
        to,
        type,
        err,
      );
    }
  }
}

// Brand-consistent template, mirroring the dealer approval/rejection emails:
// dark header, green accent, single card. The CTA is shown only when a link is
// present, and always points at an absolute URL built from the app base URL.
function renderNotificationEmail(message: string, link?: string): string {
  const base = process.env.FRONTEND_URL ?? 'http://localhost:3000';
  const url = link ? `${base}${link}` : null;

  const cta = url
    ? `<!-- CTA -->
            <table cellpadding="0" cellspacing="0" style="margin-top:8px;">
              <tr>
                <td style="border-radius:8px;background:#00DCAB;">
                  <a href="${url}"
                     style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#070707;text-decoration:none;border-radius:8px;">
                    View details
                  </a>
                </td>
              </tr>
            </table>

            <p style="margin:28px 0 0;font-size:13px;color:#a0a0a0;">
              If the button doesn't work, copy this link:<br>
              <a href="${url}" style="color:#00DCAB;word-break:break-all;">${url}</a>
            </p>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e5;max-width:560px;width:100%;">

        <!-- Header -->
        <tr>
          <td style="background:#111023;padding:28px 40px;text-align:center;">
            <span style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">Watch Bidder</span>
          </td>
        </tr>

        <!-- Green accent bar -->
        <tr><td style="height:4px;background:#00DCAB;"></td></tr>

        <!-- Body -->
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 24px;font-size:15px;color:#404040;line-height:1.6;">
              ${message}
            </p>
            ${cta}
          </td>
        </tr>

        <!-- Footer -->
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
