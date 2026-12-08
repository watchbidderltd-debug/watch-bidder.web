import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { txLinkFor, auctionOwnerLink } from './suspension-links';

@Injectable()
export class AdminSuspensionService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private platformSettings: PlatformSettingsService,
    private notifications: NotificationsService,
    private mail: MailService,
  ) {}

  async applySuspension(
    userId: string,
    role: 'seller' | 'dealer',
  ): Promise<void> {
    const graceHours = await this.platformSettings.getNumber(
      'suspension_grace_hours',
      24,
    );
    const deadlineAt = new Date(Date.now() + graceHours * 60 * 60 * 1000);
    const suspendedRole =
      role === 'dealer' ? 'dealer_suspended' : 'seller_suspended';

    await this.db.execute(
      sql`UPDATE "user"
          SET suspended_at = now(),
              suspension_deadline_at = ${deadlineAt.toISOString()},
              role = ${suspendedRole}
          WHERE id = ${userId}`,
    );
    await this.db.execute(sql`DELETE FROM session WHERE "userId" = ${userId}`);
    await this.db.execute(
      sql`INSERT INTO user_suspensions (user_id, admin_id, suspended_at, suspension_deadline_at)
          VALUES (${userId}, 'admin', now(), ${deadlineAt.toISOString()})`,
    );

    await this.freezeAuctions(userId, role, graceHours);
    if (role === 'dealer') await this.freezeBids(userId, graceHours);
    await this.freezeTransactions(userId, graceHours);

    // Email the suspended user directly. Their session is deleted above and
    // they can no longer sign in, so an in-app notification would never be
    // seen — email is the only channel that reaches them. Always sent
    // (account-critical), no CTA since there is nowhere to link them.
    const userRows = await this.db.execute(
      sql`SELECT email FROM "user" WHERE id = ${userId} LIMIT 1`,
    );
    const email = (userRows.rows[0] as { email?: string } | undefined)?.email;
    if (email) {
      await this.mail.sendNotificationEmail(
        email,
        'account_suspended',
        `Your Watch Bidder account has been suspended pending review. You won't ` +
          `be able to sign in while it is under review. If the matter isn't ` +
          `resolved within ${graceHours} hours, the suspension becomes ` +
          `permanent. If you believe this is a mistake, contact ` +
          `info@watch-bidder.com.`,
      );
    }
  }

  async liftSuspension(
    userId: string,
    role: 'seller' | 'dealer',
    suspendedAt: string,
  ): Promise<void> {
    await this.db.execute(
      sql`UPDATE "user"
          SET suspended_at = NULL,
              suspension_deadline_at = NULL,
              role = ${role}
          WHERE id = ${userId}`,
    );
    await this.db.execute(
      sql`UPDATE user_suspensions
          SET lifted_at = now(), outcome = 'reversed'
          WHERE user_id = ${userId} AND outcome IS NULL`,
    );

    const suspendedAtIso = new Date(suspendedAt).toISOString();
    await this.restoreAuctions(userId, suspendedAtIso);
    if (role === 'dealer') await this.restoreBids(userId);
    await this.restoreTransactions(userId);
  }

  private async freezeAuctions(
    userId: string,
    role: 'seller' | 'dealer',
    graceHours: number,
  ): Promise<void> {
    const audienceFilter =
      role === 'seller' ? sql`AND audience = 'public'` : sql``;
    const frozen = await this.db.execute(
      sql`UPDATE auctions
          SET status = 'frozen', updated_at = now()
          WHERE seller_id = ${userId} AND status = 'active' ${audienceFilter}
          RETURNING id, brand, model`,
    );
    for (const row of frozen.rows) {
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
        await this.notifications.createAndEmit(
          bidderId,
          'auction_frozen',
          `${auction.brand} ${auction.model} auction paused — the other party is under review. We'll update you within ${graceHours} hours.`,
          { auctionId: auction.id, link: `/dealer/auctions/${auction.id}` },
        );
      }
    }
  }

  private async freezeBids(userId: string, graceHours: number): Promise<void> {
    const frozen = await this.db.execute(
      sql`UPDATE bids
          SET status = 'frozen'
          WHERE dealer_id = ${userId} AND status = 'active'
          RETURNING id, auction_id`,
    );
    for (const row of frozen.rows) {
      const bid = row as { id: string; auction_id: string };
      const aucRows = await this.db.execute(
        sql`SELECT seller_id, brand, model, id, audience FROM auctions
            WHERE id = ${bid.auction_id} LIMIT 1`,
      );
      if (aucRows.rows.length === 0) continue;
      const auc = aucRows.rows[0] as {
        seller_id: string;
        brand: string;
        model: string;
        id: string;
        audience: string;
      };
      await this.notifications.createAndEmit(
        auc.seller_id,
        'bid_frozen',
        `A bid on your ${auc.brand} ${auc.model} is paused — the bidding party is under review. We'll update you within ${graceHours} hours.`,
        { auctionId: auc.id, bidId: bid.id, link: auctionOwnerLink(auc) },
      );
    }
  }

  private async freezeTransactions(
    userId: string,
    graceHours: number,
  ): Promise<void> {
    const frozen = await this.db.execute(
      sql`UPDATE transactions t
          SET frozen_from_status = t.status, status = 'frozen', updated_at = now()
          FROM auctions a
          WHERE t.auction_id = a.id
            AND (t.seller_id = ${userId} OR t.dealer_id = ${userId})
            AND t.status NOT IN ('complete', 'cancelled', 'frozen')
          RETURNING t.id, t.seller_id, t.dealer_id, a.audience, a.brand, a.model`,
    );
    for (const row of frozen.rows) {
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
        tx.seller_id === userId ? tx.dealer_id : tx.seller_id;
      await this.notifications.createAndEmit(
        counterPartyId,
        'transaction_frozen',
        `${tx.brand} ${tx.model} transaction paused — the other party is under review. We'll update you within ${graceHours} hours.`,
        { transactionId: tx.id, link: txLinkFor(tx, counterPartyId) },
      );
    }
  }

  private async restoreAuctions(
    userId: string,
    suspendedAt: string,
  ): Promise<void> {
    const restored = await this.db.execute(
      sql`UPDATE auctions
          SET status = 'active',
              ends_at = ends_at + (now() - ${suspendedAt}::timestamptz),
              updated_at = now()
          WHERE seller_id = ${userId} AND status = 'frozen'
          RETURNING id, brand, model`,
    );
    for (const row of restored.rows) {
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
        await this.notifications.createAndEmit(
          bidderId,
          'activity_resumed',
          `${auction.brand} ${auction.model} auction is live again — bidding has resumed.`,
          { auctionId: auction.id, link: `/dealer/auctions/${auction.id}` },
        );
      }
    }
  }

  private async restoreBids(userId: string): Promise<void> {
    const restored = await this.db.execute(
      sql`UPDATE bids SET status = 'active'
          WHERE dealer_id = ${userId} AND status = 'frozen'
          RETURNING id, auction_id`,
    );
    for (const row of restored.rows) {
      const bid = row as { id: string; auction_id: string };
      const aucRows = await this.db.execute(
        sql`SELECT seller_id, brand, model, id, audience FROM auctions
            WHERE id = ${bid.auction_id} LIMIT 1`,
      );
      if (aucRows.rows.length === 0) continue;
      const auc = aucRows.rows[0] as {
        seller_id: string;
        brand: string;
        model: string;
        id: string;
        audience: string;
      };
      await this.notifications.createAndEmit(
        auc.seller_id,
        'activity_resumed',
        `A bid on your ${auc.brand} ${auc.model} is active again.`,
        { auctionId: auc.id, bidId: bid.id, link: auctionOwnerLink(auc) },
      );
    }
  }

  private async restoreTransactions(userId: string): Promise<void> {
    const restored = await this.db.execute(
      sql`UPDATE transactions t
          SET status = COALESCE(frozen_from_status, 'pending'),
              frozen_from_status = NULL,
              updated_at = now()
          FROM auctions a
          WHERE t.auction_id = a.id
            AND (t.seller_id = ${userId} OR t.dealer_id = ${userId})
            AND t.status = 'frozen'
          RETURNING t.id, t.seller_id, t.dealer_id, a.audience, a.brand, a.model`,
    );
    for (const row of restored.rows) {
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
        tx.seller_id === userId ? tx.dealer_id : tx.seller_id;
      await this.notifications.createAndEmit(
        counterPartyId,
        'activity_resumed',
        `${tx.brand} ${tx.model} transaction is back on track.`,
        { transactionId: tx.id, link: txLinkFor(tx, counterPartyId) },
      );
    }
  }
}
