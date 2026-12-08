import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { NotificationsService } from '../notifications/notifications.service';
import {
  conversationsTable,
  messagesTable,
  userTable,
} from '../database/schema';
import { messagesLinkForRole } from './messages-link';

@Injectable()
export class MessagesService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private readonly notifications: NotificationsService,
  ) {}

  private participantKey(userAId: string, userBId: string) {
    const [a, b] = [userAId, userBId].sort();
    return `${a}::${b}`;
  }

  private async getConversationForUser(conversationId: string, userId: string) {
    const [conversation] = await this.db
      .select({
        id: conversationsTable.id,
        userAId: conversationsTable.userAId,
        userBId: conversationsTable.userBId,
      })
      .from(conversationsTable)
      .where(eq(conversationsTable.id, conversationId))
      .limit(1);

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    if (conversation.userAId !== userId && conversation.userBId !== userId) {
      throw new BadRequestException(
        'You are not a participant in this conversation',
      );
    }

    return conversation;
  }

  async ensureConversation(userId: string, otherUserId: string) {
    if (!otherUserId || userId === otherUserId) {
      throw new BadRequestException('Invalid otherUserId');
    }

    const [otherUser] = await this.db
      .select({ id: userTable.id, name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, otherUserId))
      .limit(1);

    if (!otherUser) {
      throw new NotFoundException('Other participant not found');
    }

    const key = this.participantKey(userId, otherUserId);
    const existing = await this.findConversationByKey(key);

    if (existing) {
      return { id: existing.id, otherUserId, otherUserName: otherUser.name };
    }

    // onConflictDoNothing rather than a bare insert: two backend instances
    // share one database and the listing pages now expose this as a button, so
    // two ensures can land at once. Losing that race must reuse the winner's
    // conversation, not 500 on the participant_key unique constraint — that is
    // the "reused, not duplicated" guarantee.
    const [created] = await this.db
      .insert(conversationsTable)
      .values({
        participantKey: key,
        userAId: userId,
        userBId: otherUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: conversationsTable.participantKey })
      .returning({ id: conversationsTable.id });

    const conversation = created ?? (await this.findConversationByKey(key));

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return {
      id: conversation.id,
      otherUserId,
      otherUserName: otherUser.name,
    };
  }

  private async findConversationByKey(participantKey: string) {
    const [conversation] = await this.db
      .select({ id: conversationsTable.id })
      .from(conversationsTable)
      .where(eq(conversationsTable.participantKey, participantKey))
      .limit(1);

    return conversation ?? null;
  }

  async listConversations(userId: string) {
    const conversations = await this.db
      .select({
        id: conversationsTable.id,
        userAId: conversationsTable.userAId,
        userBId: conversationsTable.userBId,
        updatedAt: conversationsTable.updatedAt,
      })
      .from(conversationsTable)
      .where(
        or(
          eq(conversationsTable.userAId, userId),
          eq(conversationsTable.userBId, userId),
        ),
      )
      .orderBy(desc(conversationsTable.updatedAt));

    const list = await Promise.all(
      conversations.map(async (conversation) => {
        const otherUserId =
          conversation.userAId === userId
            ? conversation.userBId
            : conversation.userAId;

        const [[otherUser], [lastMessage], [unread]] = await Promise.all([
          this.db
            .select({ id: userTable.id, name: userTable.name })
            .from(userTable)
            .where(eq(userTable.id, otherUserId))
            .limit(1),
          this.db
            .select({
              id: messagesTable.id,
              senderId: messagesTable.senderId,
              receiverId: messagesTable.receiverId,
              text: messagesTable.text,
              type: messagesTable.type,
              metadata: messagesTable.metadata,
              read: messagesTable.read,
              createdAt: messagesTable.createdAt,
            })
            .from(messagesTable)
            .where(eq(messagesTable.conversationId, conversation.id))
            .orderBy(desc(messagesTable.createdAt))
            .limit(1),
          this.db
            .select({ count: sql<number>`count(*)::int` })
            .from(messagesTable)
            .where(
              and(
                eq(messagesTable.conversationId, conversation.id),
                eq(messagesTable.receiverId, userId),
                eq(messagesTable.read, false),
              ),
            )
            .limit(1),
        ]);

        return {
          id: conversation.id,
          otherUserId,
          otherUserName: otherUser?.name ?? 'Unknown',
          updatedAt: conversation.updatedAt,
          lastMessage: lastMessage ?? null,
          unreadCount: unread?.count ?? 0,
        };
      }),
    );

    return list.sort((a, b) => {
      const at = a.lastMessage?.createdAt ?? a.updatedAt;
      const bt = b.lastMessage?.createdAt ?? b.updatedAt;
      return bt.getTime() - at.getTime();
    });
  }

  async listMessages(conversationId: string, userId: string) {
    await this.getConversationForUser(conversationId, userId);

    return this.db
      .select({
        id: messagesTable.id,
        conversationId: messagesTable.conversationId,
        senderId: messagesTable.senderId,
        receiverId: messagesTable.receiverId,
        text: messagesTable.text,
        type: messagesTable.type,
        metadata: messagesTable.metadata,
        read: messagesTable.read,
        createdAt: messagesTable.createdAt,
      })
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, conversationId))
      .orderBy(messagesTable.createdAt);
  }

  async sendMessage(
    userId: string,
    payload: {
      conversationId: string;
      text: string;
      type?: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    const text = payload.text?.trim();
    if (!text) {
      throw new BadRequestException('Message text is required');
    }

    const conversation = await this.getConversationForUser(
      payload.conversationId,
      userId,
    );

    const receiverId =
      conversation.userAId === userId
        ? conversation.userBId
        : conversation.userAId;

    // Read BEFORE the insert: the receiver having nothing unread here means
    // this message starts a fresh burst, and only the first message of a burst
    // is worth a notification. Otherwise a five-line conversation sends five
    // emails. The counter resets the moment they open the thread.
    const unreadBefore = await this.unreadInConversation(
      conversation.id,
      receiverId,
    );
    const isFirstUnread = unreadBefore === 0;

    const now = new Date();
    const [inserted] = await this.db
      .insert(messagesTable)
      .values({
        conversationId: conversation.id,
        senderId: userId,
        receiverId,
        text,
        type: payload.type?.trim() || 'text',
        metadata: payload.metadata ?? null,
        read: false,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: messagesTable.id,
        conversationId: messagesTable.conversationId,
        senderId: messagesTable.senderId,
        receiverId: messagesTable.receiverId,
        text: messagesTable.text,
        type: messagesTable.type,
        metadata: messagesTable.metadata,
        read: messagesTable.read,
        createdAt: messagesTable.createdAt,
      });

    await this.db
      .update(conversationsTable)
      .set({ updatedAt: now })
      .where(eq(conversationsTable.id, conversation.id));

    if (isFirstUnread) {
      await this.notifyNewMessage(
        inserted.id,
        userId,
        receiverId,
        conversation.id,
      );
    }

    return inserted;
  }

  // Bell + email for a message the recipient has not been told about yet. The
  // message row is already committed by the time this runs, so every failure is
  // swallowed and logged: a broken notification must never lose a message.
  private async notifyNewMessage(
    messageId: string,
    senderId: string,
    receiverId: string,
    conversationId: string,
  ) {
    try {
      const [sender] = await this.db
        .select({ name: userTable.name })
        .from(userTable)
        .where(eq(userTable.id, senderId))
        .limit(1);

      // `role` is a Better-Auth column, not in the Drizzle schema — read it the
      // same raw way users.service.ts and dealer.guard.ts do.
      const result = await this.db.execute(
        sql`SELECT role FROM "user" WHERE id = ${receiverId} LIMIT 1`,
      );
      const role = (result.rows[0] as { role?: string } | undefined)?.role;

      const senderName = sender?.name?.trim() || 'A Watch Bidder member';

      await this.notifications.createAndEmit(
        receiverId,
        'message_received',
        `${senderName} sent you a message`,
        { link: messagesLinkForRole(role ?? null, conversationId) },
        `message_received:${messageId}`,
      );
    } catch (err) {
      console.error(
        '[MessagesService] new-message notification failed',
        messageId,
        err,
      );
    }
  }

  private async unreadInConversation(conversationId: string, userId: string) {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(messagesTable)
      .where(
        and(
          eq(messagesTable.conversationId, conversationId),
          eq(messagesTable.receiverId, userId),
          eq(messagesTable.read, false),
        ),
      )
      .limit(1);

    return row?.count ?? 0;
  }

  async markConversationRead(conversationId: string, userId: string) {
    await this.getConversationForUser(conversationId, userId);

    const now = new Date();
    await this.db
      .update(messagesTable)
      .set({ read: true, updatedAt: now })
      .where(
        and(
          eq(messagesTable.conversationId, conversationId),
          eq(messagesTable.receiverId, userId),
          eq(messagesTable.read, false),
        ),
      );

    return { ok: true };
  }

  async unreadCount(userId: string) {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(messagesTable)
      .where(
        and(
          eq(messagesTable.receiverId, userId),
          eq(messagesTable.read, false),
        ),
      )
      .limit(1);

    return { unreadCount: row?.count ?? 0 };
  }
}
