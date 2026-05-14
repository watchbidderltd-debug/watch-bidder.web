import {
  ConnectedSocket,
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { eq } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { sessionTable } from '../database/schema';

@Injectable()
@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    credentials: true,
  },
  path: '/messages/socket.io',
})
export class MessagesGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;

  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  private parseToken(client: Socket) {
    const authPayload = client.handshake.auth;
    const authTokenRaw =
      authPayload && typeof authPayload === 'object' && 'token' in authPayload
        ? (authPayload as { token?: unknown }).token
        : undefined;

    if (typeof authTokenRaw === 'string' && authTokenRaw.length > 0) {
      return authTokenRaw.startsWith('Bearer ')
        ? authTokenRaw.replace('Bearer ', '')
        : authTokenRaw;
    }

    const authHeader = client.handshake.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.replace('Bearer ', '');
    }

    const cookie = client.handshake.headers.cookie ?? '';
    const rawToken = cookie
      .split(';')
      .map((v) => v.trim())
      .find(
        (v) =>
          v.startsWith('__Secure-better-auth.session_token=') ||
          v.startsWith('better-auth.session_token='),
      )
      ?.split('=')[1];

    return rawToken;
  }

  async handleConnection(@ConnectedSocket() client: Socket) {
    try {
      const raw = this.parseToken(client);
      const token = raw?.split('.')[0];
      if (!token) {
        throw new UnauthorizedException('No session token provided');
      }

      const sessions: Array<{ userId: string; expiresAt: Date }> = await this.db
        .select({
          userId: sessionTable.userId,
          expiresAt: sessionTable.expiresAt,
        })
        .from(sessionTable)
        .where(eq(sessionTable.token, token))
        .limit(1);

      const session = sessions[0];

      if (!session || session.expiresAt < new Date()) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      const socketData = client.data as { userId?: string };
      socketData.userId = session.userId;
      await client.join(`user:${session.userId}`);
    } catch {
      client.disconnect(true);
    }
  }

  emitMessageCreated(userIds: string[], payload: Record<string, unknown>) {
    const uniqueUserIds = Array.from(new Set(userIds));
    for (const userId of uniqueUserIds) {
      this.server.to(`user:${userId}`).emit('message.created', payload);
    }
  }

  emitConversationRead(userIds: string[], payload: Record<string, unknown>) {
    const uniqueUserIds = Array.from(new Set(userIds));
    for (const userId of uniqueUserIds) {
      this.server.to(`user:${userId}`).emit('conversation.read', payload);
    }
  }

  emitNotificationCount(userId: string, count: number) {
    this.server.to(`user:${userId}`).emit('notification.count', { count });
  }
}
