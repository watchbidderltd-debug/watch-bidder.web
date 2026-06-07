import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { MessagesGateway } from '../messages/messages.gateway';
import { MailService } from '../mail/mail.service';
import { notificationsTable } from '../database/schema';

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
    // When a dedupeKey is given, the unique constraint makes the insert a no-op
    // if this notification was already delivered — a retry or a second backend
    // sharing the DB cannot create a duplicate. Skip the live push too in that
    // case. Without a key (NULL), every insert goes through as before.
    const inserted = await this.db
      .insert(notificationsTable)
      .values({ userId, type, message, metadata, dedupeKey })
      .onConflictDoNothing({ target: notificationsTable.dedupeKey })
      .returning({ id: notificationsTable.id });

    if (inserted.length === 0) return;

    const count = await this.unreadCount(userId);
    this.gateway.emitNotificationCount(userId, count);

    // Email the same notification on a second channel. Fire-and-forget: the
    // helper swallows every failure, so a broken SMTP send can neither block
    // nor roll back the in-app notification or the triggering action.
    const link = typeof metadata.link === 'string' ? metadata.link : undefined;
    void this.emailNotification(userId, type, message, link);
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
      .where(eq(notificationsTable.userId, userId))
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
        ),
      )
      .limit(1);
    return row?.count ?? 0;
  }
}
