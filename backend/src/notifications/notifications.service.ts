import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { MessagesGateway } from '../messages/messages.gateway';
import { notificationsTable } from '../database/schema';

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private gateway: MessagesGateway,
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
