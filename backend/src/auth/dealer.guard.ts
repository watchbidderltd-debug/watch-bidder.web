import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { AuthGuard } from './auth.guard';
import { hasPaidDealerAccess, isDealerSurfaceRole } from './dealer-access';

// Role gate for the dealer-only surfaces. AuthGuard already resolves the
// session, rejects expired tokens and blocks suspended accounts; this adds the
// role check AuthGuard deliberately does not do.
//
// Extends AuthGuard rather than copying its token block. AdminGuard took the
// copy-paste route and has already drifted — it never checks suspendedAt.
//
// `role` is Better-Auth-managed and is not declared in schema.ts, so it is read
// with raw SQL, the same way admin.guard.ts and users.service.ts do.
//
// Use INSTEAD of AuthGuard, never alongside it: super.canActivate() runs the
// whole of AuthGuard, so listing both would query the session twice.
@Injectable()
export class DealerGuard extends AuthGuard {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Session first, so a suspended user still gets AuthGuard's
    // ACCOUNT_SUSPENDED — the exact string the frontend interceptor keys on to
    // sign them out. Checking the role first would swallow that.
    await super.canActivate(context);

    const req = context.switchToHttp().getRequest<{ user: { id: string } }>();

    const result = await this.db.execute(
      sql`SELECT role,
                 subscription_status AS "subscriptionStatus",
                 free_access_enabled AS "freeAccessEnabled"
          FROM "user" WHERE id = ${req.user.id} LIMIT 1`,
    );
    const user = result.rows[0] as
      | {
          role: string | null;
          subscriptionStatus: string | null;
          freeAccessEnabled: boolean | null;
        }
      | undefined;
    const role = user?.role ?? null;

    if (!isDealerSurfaceRole(role)) {
      // 403, never 401 — the frontend signs the user out on any 401. And the
      // message must not be ACCOUNT_SUSPENDED, which triggers the same path.
      throw new ForbiddenException('Dealer access required');
    }

    if (
      !hasPaidDealerAccess({
        role,
        subscriptionStatus: user?.subscriptionStatus ?? null,
        freeAccessEnabled: user?.freeAccessEnabled ?? null,
      })
    ) {
      // Same 403 rules as above. A separate message so the client can tell
      // "not a dealer" from "dealer who hasn't paid".
      throw new ForbiddenException('SUBSCRIPTION_REQUIRED');
    }

    return true;
  }
}
