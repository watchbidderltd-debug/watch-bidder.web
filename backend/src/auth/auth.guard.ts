import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { sessionTable, userTable } from '../database/schema';

@Injectable()
export class AuthGuard implements CanActivate {
  // protected so DealerGuard can extend this rather than copy the token block.
  constructor(@Inject(DRIZZLE_TOKEN) protected db: DrizzleDB) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      cookies?: Record<string, string>;
      headers: Record<string, string>;
      user?: { id: string };
    }>();

    // Accept token from cookie (Better Auth default) or Authorization: Bearer
    const cookieToken =
      req.cookies?.['__Secure-better-auth.session_token'] ??
      req.cookies?.['better-auth.session_token'];
    const bearerToken = req.headers?.['authorization']?.replace('Bearer ', '');
    const raw = cookieToken ?? bearerToken;
    if (!raw) {
      throw new UnauthorizedException('No session token provided');
    }

    // Better Auth cookie format: "{token}.{hmac-signature}" — DB stores only the token part
    const token = raw.split('.')[0];

    if (!token) {
      throw new UnauthorizedException('No session token provided');
    }
    const result = await this.db
      .select({
        sessionId: sessionTable.id,
        expiresAt: sessionTable.expiresAt,
        userId: userTable.id,
        suspendedAt: userTable.suspendedAt,
      })
      .from(sessionTable)
      .innerJoin(userTable, eq(sessionTable.userId, userTable.id))
      .where(eq(sessionTable.token, token))
      .limit(1);

    if (result.length === 0 || result[0].expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    if (result[0].suspendedAt) {
      throw new ForbiddenException('ACCOUNT_SUSPENDED');
    }

    req.user = { id: result[0].userId };
    return true;
  }
}
