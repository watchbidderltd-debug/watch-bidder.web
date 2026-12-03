import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from './auth.guard';
import { DealerGuard } from './dealer.guard';

// dealer-access.spec.ts covers the rules; this covers the wiring. The guard
// sits on every dealer route (bidding, search, inventory, offers, directory,
// recent views, vouches), so if it stops applying the paywall rule, an unpaid
// dealer gets the whole dealer API back — and nothing in the UI would show it.
describe('DealerGuard', () => {
  type Row = {
    role: string | null;
    subscriptionStatus: string | null;
    freeAccessEnabled: boolean | null;
  };

  const context = {
    switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1' } }) }),
  } as unknown as ExecutionContext;

  const guardFor = (row: Row | undefined) => {
    const db = {
      execute: jest.fn().mockResolvedValue({ rows: row ? [row] : [] }),
    };
    return new DealerGuard(db as never);
  };

  // The session part is AuthGuard's job and has its own behaviour; here we
  // only care what DealerGuard adds on top.
  beforeEach(() => {
    jest.spyOn(AuthGuard.prototype, 'canActivate').mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  const rejection = async (row: Row | undefined) => {
    try {
      await guardFor(row).canActivate(context);
    } catch (err) {
      return err as ForbiddenException;
    }
    throw new Error('expected the guard to reject');
  };

  it('lets a paying dealer through', async () => {
    await expect(
      guardFor({
        role: 'dealer',
        subscriptionStatus: 'active',
        freeAccessEnabled: false,
      }).canActivate(context),
    ).resolves.toBe(true);
  });

  it('lets a dealer with free access through', async () => {
    await expect(
      guardFor({
        role: 'dealer',
        subscriptionStatus: 'none',
        freeAccessEnabled: true,
      }).canActivate(context),
    ).resolves.toBe(true);
  });

  it('lets an admin through without a subscription', async () => {
    await expect(
      guardFor({
        role: 'admin',
        subscriptionStatus: null,
        freeAccessEnabled: false,
      }).canActivate(context),
    ).resolves.toBe(true);
  });

  // The bug this guard change fixes: approved, never paid, could still bid.
  it('rejects an approved dealer who has not paid with SUBSCRIPTION_REQUIRED', async () => {
    const err = await rejection({
      role: 'dealer',
      subscriptionStatus: 'none',
      freeAccessEnabled: false,
    });
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.message).toBe('SUBSCRIPTION_REQUIRED');
  });

  // Not a dealer at all keeps its original message, so the client can tell
  // the two cases apart.
  it('still rejects a pending dealer as not a dealer', async () => {
    const err = await rejection({
      role: 'dealer_pending',
      subscriptionStatus: 'active',
      freeAccessEnabled: true,
    });
    expect(err.message).toBe('Dealer access required');
  });

  it('fails closed when the user row is missing', async () => {
    const err = await rejection(undefined);
    expect(err).toBeInstanceOf(ForbiddenException);
  });

  // frontend/src/lib/api.ts signs the user out on a 401, or a 403 whose
  // message is ACCOUNT_SUSPENDED. An unpaid dealer must be shown the paywall,
  // not logged out.
  it('never answers an unpaid dealer in a way that signs them out', async () => {
    const err = await rejection({
      role: 'dealer',
      subscriptionStatus: 'past_due',
      freeAccessEnabled: false,
    });
    expect(err.getStatus()).toBe(403);
    expect(err.message).not.toBe('ACCOUNT_SUSPENDED');
  });
});
