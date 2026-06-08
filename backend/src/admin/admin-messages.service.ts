import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';

// Conversations are seller↔dealer threads. The role is what tells the two
// participants apart — anything starting 'dealer' (incl. 'dealer_suspended')
// is the dealer side, everything else is treated as the seller.
const isDealerRole = (role: string | null) => !!role?.startsWith('dealer');

type RawConversationRow = {
  id: string;
  updatedAt: Date;
  userAId: string;
  userAName: string;
  userARole: string | null;
  userBId: string;
  userBName: string;
  userBRole: string | null;
  lastMessageText: string | null;
  lastMessageAt: Date | null;
  messageCount: number;
};

export type AdminConversationRow = {
  id: string;
  sellerId: string;
  sellerName: string;
  dealerId: string;
  dealerName: string;
  lastMessage: string | null;
  lastActivityAt: Date;
  messageCount: number;
};

export type PaginatedConversations = {
  items: AdminConversationRow[];
  total: number;
  page: number;
  limit: number;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Split a conversation's two participants into seller/dealer by role.
function splitParticipants(row: {
  userAId: string;
  userAName: string;
  userARole: string | null;
  userBId: string;
  userBName: string;
  userBRole: string | null;
}) {
  const aIsDealer = isDealerRole(row.userARole);
  const dealer = aIsDealer
    ? { id: row.userAId, name: row.userAName }
    : { id: row.userBId, name: row.userBName };
  const seller = aIsDealer
    ? { id: row.userBId, name: row.userBName }
    : { id: row.userAId, name: row.userAName };
  return { seller, dealer };
}

@Injectable()
export class AdminMessagesService {
  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  async listConversations(
    page: number,
    limit: number,
    search?: string,
  ): Promise<PaginatedConversations> {
    const offset = (page - 1) * limit;
    const term = search?.trim();
    const searchFilter = term
      ? sql`AND (ua.name ILIKE ${`%${term}%`} OR ub.name ILIKE ${`%${term}%`})`
      : sql``;

    const [rows, countResult] = await Promise.all([
      this.db.execute(
        sql`SELECT
              c.id,
              c.updated_at       AS "updatedAt",
              ua.id              AS "userAId",
              ua.name            AS "userAName",
              ua.role            AS "userARole",
              ub.id              AS "userBId",
              ub.name            AS "userBName",
              ub.role            AS "userBRole",
              lm.text            AS "lastMessageText",
              lm.created_at      AS "lastMessageAt",
              lm.sender_id       AS "lastMessageSenderId",
              (
                SELECT COUNT(*)::int
                FROM messages m
                WHERE m.conversation_id = c.id
              ) AS "messageCount"
            FROM conversations c
            JOIN "user" ua ON c.user_a_id = ua.id
            JOIN "user" ub ON c.user_b_id = ub.id
            LEFT JOIN LATERAL (
              SELECT m.text, m.created_at, m.sender_id
              FROM messages m
              WHERE m.conversation_id = c.id
              ORDER BY m.created_at DESC
              LIMIT 1
            ) lm ON true
            WHERE 1=1 ${searchFilter}
            ORDER BY COALESCE(lm.created_at, c.updated_at) DESC
            LIMIT ${limit} OFFSET ${offset}`,
      ),
      this.db.execute(
        sql`SELECT COUNT(*)::int AS total
            FROM conversations c
            JOIN "user" ua ON c.user_a_id = ua.id
            JOIN "user" ub ON c.user_b_id = ub.id
            WHERE 1=1 ${searchFilter}`,
      ),
    ]);

    const items = (rows.rows as RawConversationRow[]).map((r) => {
      const { seller, dealer } = splitParticipants(r);
      return {
        id: r.id,
        sellerId: seller.id,
        sellerName: seller.name,
        dealerId: dealer.id,
        dealerName: dealer.name,
        lastMessage: r.lastMessageText,
        lastActivityAt: r.lastMessageAt ?? r.updatedAt,
        messageCount: r.messageCount,
      };
    });

    return {
      items,
      total: (countResult.rows[0] as { total: number }).total,
      page,
      limit,
    };
  }

  async getConversation(id: string): Promise<unknown> {
    // A non-UUID id can't match the uuid column (and would throw in Postgres),
    // so treat a malformed id as simply "not found".
    if (!UUID_RE.test(id)) {
      throw new NotFoundException('Conversation not found');
    }

    const convRows = await this.db.execute(
      sql`SELECT
            c.id,
            ua.id   AS "userAId",
            ua.name AS "userAName",
            ua.role AS "userARole",
            ub.id   AS "userBId",
            ub.name AS "userBName",
            ub.role AS "userBRole"
          FROM conversations c
          JOIN "user" ua ON c.user_a_id = ua.id
          JOIN "user" ub ON c.user_b_id = ub.id
          WHERE c.id = ${id}
          LIMIT 1`,
    );

    const conv = convRows.rows[0] as
      | {
          id: string;
          userAId: string;
          userAName: string;
          userARole: string | null;
          userBId: string;
          userBName: string;
          userBRole: string | null;
        }
      | undefined;
    if (!conv) throw new NotFoundException('Conversation not found');

    const { seller, dealer } = splitParticipants(conv);

    const msgRows = await this.db.execute(
      sql`SELECT
            m.id,
            m.text,
            m.created_at AS "createdAt",
            m.sender_id  AS "senderId",
            u.name       AS "senderName",
            u.role       AS "senderRole"
          FROM messages m
          JOIN "user" u ON m.sender_id = u.id
          WHERE m.conversation_id = ${id}
          ORDER BY m.created_at ASC`,
    );

    return {
      conversationId: conv.id,
      sellerId: seller.id,
      sellerName: seller.name,
      dealerId: dealer.id,
      dealerName: dealer.name,
      messages: msgRows.rows,
    };
  }
}
