import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { MessagesGateway } from '../messages/messages.gateway';
import { MailService } from '../mail/mail.service';
import {
  notificationsTable,
  notificationPreferencesTable,
} from '../database/schema';
import {
  CATEGORIES,
  CHANNELS,
  CRITICAL_TYPES,
  typeToCategory,
  type NotificationCategory,
  type NotificationChannel,
} from './notification-categories';

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private gateway: MessagesGateway,
    private mail: MailService,
  ) {}

  async createAndEmit(
    userId: string,
    type: string,
    message: string,
    metadata: Record<string, unknown>,
    dedupeKey?: string,
  ): Promise<void> {
    // Account-critical types are always delivered on both channels; everything
    // else honours the recipient's per-category preferences (defaulting on).
    const { inApp, email } = CRITICAL_TYPES.has(type)
      ? { inApp: true, email: true }
      : await this.channelPrefs(userId, typeToCategory(type));

    // Both channels muted for this category — nothing to deliver or record.
    if (!inApp && !email) return;

    // Always write the row, even when in-app is muted. It is the idempotency
    // record that both the dedupeKey unique constraint and the cron anti-joins
    // (NOT EXISTS on notifications.dedupe_key) rely on to fire each event once —
    // for BOTH channels. A muted-in-app row is kept but `suppressed`, so it is
    // hidden from the user's list yet still blocks re-sends. An empty result
    // means a previous pass already delivered this, so stop both channels.
    const inserted = await this.db
      .insert(notificationsTable)
      .values({
        userId,
        type,
        message,
        metadata,
        dedupeKey,
        suppressed: !inApp,
      })
      .onConflictDoNothing({ target: notificationsTable.dedupeKey })
      .returning({ id: notificationsTable.id });

    if (inserted.length === 0) return;

    if (inApp) {
      const count = await this.unreadCount(userId);
      this.gateway.emitNotificationCount(userId, count);
    }

    // Email channel. Fire-and-forget: the helper swallows every failure, so a
    // broken SMTP send can neither block nor roll back the in-app notification
    // or the triggering action.
    if (email) {
      const link =
        typeof metadata.link === 'string' ? metadata.link : undefined;
      void this.emailNotification(userId, type, message, link);
    }
  }

  // Looks up the recipient's address and sends the notification email. The
  // `email` column is owned by better-auth and not in the Drizzle schema, so it
  // is read with raw SQL. All failures are caught here.
  private async emailNotification(
    userId: string,
    type: string,
    message: string,
    link?: string,
  ): Promise<void> {
    // Promotions send their own dedicated email, gated by a per-promo
    // emailEnabled toggle — emailing here too would double-send and ignore that
    // toggle. Let the promotions module own that channel.
    if (type === 'promo_discount') return;

    try {
      const result = await this.db.execute(
        sql`SELECT email FROM "user" WHERE id = ${userId} LIMIT 1`,
      );
      const email = (result.rows[0] as { email?: string } | undefined)?.email;
      if (!email) return;
      await this.mail.sendNotificationEmail(email, type, message, link);
    } catch (err) {
      console.error(
        '[NotificationsService] notification email failed',
        userId,
        type,
        err,
      );
    }
  }

  // Resolves the in_app/email toggles for one category. An absent row means the
  // default — on.
  private async channelPrefs(
    userId: string,
    category: NotificationCategory,
  ): Promise<{ inApp: boolean; email: boolean }> {
    const rows = await this.db
      .select({
        channel: notificationPreferencesTable.channel,
        enabled: notificationPreferencesTable.enabled,
      })
      .from(notificationPreferencesTable)
      .where(
        and(
          eq(notificationPreferencesTable.userId, userId),
          eq(notificationPreferencesTable.category, category),
        ),
      );
    const byChannel = new Map(rows.map((r) => [r.channel, r.enabled]));
    return {
      inApp: byChannel.get('in_app') ?? true,
      email: byChannel.get('email') ?? true,
    };
  }

  // Full toggle matrix for the settings screen: every category × channel, with
  // unset entries defaulting to on.
  async getPreferences(
    userId: string,
  ): Promise<
    Record<NotificationCategory, Record<NotificationChannel, boolean>>
  > {
    const rows = await this.db
      .select({
        category: notificationPreferencesTable.category,
        channel: notificationPreferencesTable.channel,
        enabled: notificationPreferencesTable.enabled,
      })
      .from(notificationPreferencesTable)
      .where(eq(notificationPreferencesTable.userId, userId));

    const overrides = new Map(
      rows.map((r) => [`${r.category}:${r.channel}`, r.enabled]),
    );

    const matrix = {} as Record<
      NotificationCategory,
      Record<NotificationChannel, boolean>
    >;
    for (const category of CATEGORIES) {
      matrix[category] = {} as Record<NotificationChannel, boolean>;
      for (const channel of CHANNELS) {
        matrix[category][channel] =
          overrides.get(`${category}:${channel}`) ?? true;
      }
    }
    return matrix;
  }

  async setPreference(
    userId: string,
    category: string,
    channel: string,
    enabled: boolean,
  ): Promise<void> {
    if (!CATEGORIES.includes(category as NotificationCategory)) {
      throw new BadRequestException('Invalid category');
    }
    if (!CHANNELS.includes(channel as NotificationChannel)) {
      throw new BadRequestException('Invalid channel');
    }

    await this.db
      .insert(notificationPreferencesTable)
      .values({ userId, category, channel, enabled, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: [
          notificationPreferencesTable.userId,
          notificationPreferencesTable.category,
          notificationPreferencesTable.channel,
        ],
        set: { enabled, updatedAt: new Date() },
      });
  }

  async getNotifications(userId: string) {
    return this.db
      .select({
        id: notificationsTable.id,
        type: notificationsTable.type,
        message: notificationsTable.message,
        metadata: notificationsTable.metadata,
        read: notificationsTable.read,
        createdAt: notificationsTable.createdAt,
      })
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.suppressed, false),
        ),
      )
      .orderBy(sql`${notificationsTable.createdAt} DESC`);
  }

  async markRead(id: string, userId: string): Promise<void> {
    const [row] = await this.db
      .select({ id: notificationsTable.id })
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.id, id),
          eq(notificationsTable.userId, userId),
        ),
      )
      .limit(1);

    if (!row) throw new NotFoundException('Notification not found');

    await this.db
      .update(notificationsTable)
      .set({ read: true })
      .where(eq(notificationsTable.id, id));

    const count = await this.unreadCount(userId);
    this.gateway.emitNotificationCount(userId, count);
  }

  async markAllRead(userId: string): Promise<void> {
    await this.db
      .update(notificationsTable)
      .set({ read: true })
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.read, false),
        ),
      );
    this.gateway.emitNotificationCount(userId, 0);
  }

  async unreadCount(userId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.read, false),
          eq(notificationsTable.suppressed, false),
        ),
      )
      .limit(1);
    return row?.count ?? 0;
  }
}
