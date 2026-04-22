import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { sessionTable } from '../database/schema';
import { sql } from 'drizzle-orm';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(@Inject(DRIZZLE_TOKEN) private db: DrizzleDB) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      cookies?: Record<string, string>;
      headers: Record<string, string>;
      user?: { id: string };
    }>();

    const cookieToken =
      req.cookies?.['__Secure-better-auth.session_token'] ??
      req.cookies?.['better-auth.session_token'];
    const bearerToken = req.headers?.['authorization']?.replace('Bearer ', '');
    const raw = cookieToken ?? bearerToken;
    if (!raw) throw new UnauthorizedException('No session token');

    const token = raw.split('.')[0];
    if (!token) throw new UnauthorizedException('No session token');

    const result = await this.db.execute(
      sql`SELECT s.id, s."expiresAt", u.id AS user_id, u.role
          FROM session s
          JOIN "user" u ON s."userId" = u.id
          WHERE s.token = ${token}
          LIMIT 1`,
    );

    const row = result.rows[0] as
      | { user_id: string; role: string; expiresAt: Date }
      | undefined;

    if (!row || new Date(row.expiresAt) < new Date()) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    if (row.role !== 'admin') {
      throw new ForbiddenException('Admin access required');
    }

    req.user = { id: row.user_id };
    return true;
  }
}
