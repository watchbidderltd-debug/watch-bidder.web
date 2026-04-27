import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  conversationsTable,
  messagesTable,
  userTable,
} from '../database/schema';

@Injectable()
export class MessagesService {
  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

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
    const [existing] = await this.db
      .select({
        id: conversationsTable.id,
        userAId: conversationsTable.userAId,
        userBId: conversationsTable.userBId,
        updatedAt: conversationsTable.updatedAt,
      })
      .from(conversationsTable)
      .where(eq(conversationsTable.participantKey, key))
      .limit(1);

    if (existing) {
      return { id: existing.id, otherUserId, otherUserName: otherUser.name };
    }

    const [created] = await this.db
      .insert(conversationsTable)
      .values({
        participantKey: key,
        userAId: userId,
        userBId: otherUserId,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning({ id: conversationsTable.id });

    return {
      id: created.id,
      otherUserId,
      otherUserName: otherUser.name,
    };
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

    return inserted;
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
