import {
  canStartDealerCheckout,
  hasPaidDealerAccess,
  isDealerSurfaceRole,
} from './dealer-access';

// These encode who the dealer-only surfaces are for, and both failure modes
// matter in opposite directions. Too loose and any logged-in seller reads the
// dealer directory, inventory and pricing through the pass-through proxy at
// frontend/src/app/api/backend/[...slug]/route.ts — the bypass risk blind
// bidding exists to prevent. Too strict and a real dealer flow silently 403s.
describe('isDealerSurfaceRole', () => {
  // Approval is an explicit admin action (admin-users.service.ts approve()),
  // and role === 'dealer' is what it sets. Role alone is the gate.
  it('allows an approved dealer', () => {
    expect(isDealerSurfaceRole('dealer')).toBe(true);
  });

  // Admins pass, matching canViewDealerProfile — the rule already used for who
  // may see dealer-scoped data.
  it('allows an admin', () => {
    expect(isDealerSurfaceRole('admin')).toBe(true);
  });

  // Held from completeDealerStep4 until an admin approves. If this ever passes,
  // an unvetted applicant gets the paid dealer surface for free.
  it('blocks dealer_pending', () => {
    expect(isDealerSurfaceRole('dealer_pending')).toBe(false);
  });

  // These two exist to catch anyone rewriting the predicate as
  // role.startsWith('dealer'), which would admit all three dealer_* values.
  it('blocks dealer_rejected', () => {
    expect(isDealerSurfaceRole('dealer_rejected')).toBe(false);
  });

  it('blocks dealer_suspended', () => {
    expect(isDealerSurfaceRole('dealer_suspended')).toBe(false);
  });

  it('blocks a seller', () => {
    expect(isDealerSurfaceRole('seller')).toBe(false);
  });

  // Better Auth's default for every new account. A dealer holds this all the
  // way through registration step 4, which is why dealer/documents is
  // deliberately left on AuthGuard — guarding it would break signup.
  it('blocks the default "user" role', () => {
    expect(isDealerSurfaceRole('user')).toBe(false);
  });

  // Unknown or legacy rows must fail closed.
  it('blocks a null role', () => {
    expect(isDealerSurfaceRole(null)).toBe(false);
  });
});

// The server-side paywall. Too loose and an approved dealer bids without ever
// paying, by calling the API directly past the frontend paywall. Too strict and
// a paying dealer, or one an admin gave free access, is locked out.
describe('hasPaidDealerAccess', () => {
  const dealer = (
    subscriptionStatus: string | null,
    freeAccessEnabled: boolean | null = false,
  ) => ({ role: 'dealer', subscriptionStatus, freeAccessEnabled });

  it('allows a dealer with an active subscription', () => {
    expect(hasPaidDealerAccess(dealer('active'))).toBe(true);
  });

  // approve() leaves every newly approved dealer here — the exact gap this
  // closes. Before the fix they had the whole dealer API, bidding included.
  it("blocks an approved dealer who hasn't subscribed ('none')", () => {
    expect(hasPaidDealerAccess(dealer('none'))).toBe(false);
  });

  // past_due is only set once Stripe has exhausted its retries
  // (onPaymentFailed), and the frontend layout already blocks it.
  it('blocks a dealer whose payment failed for good (past_due)', () => {
    expect(hasPaidDealerAccess(dealer('past_due'))).toBe(false);
  });

  it('blocks a dealer who cancelled', () => {
    expect(hasPaidDealerAccess(dealer('cancelled'))).toBe(false);
  });

  // Rows written before subscriptions existed have no status at all.
  it('blocks a dealer with no subscription status', () => {
    expect(hasPaidDealerAccess(dealer(null))).toBe(false);
  });

  // Free access is the admin's way to waive the fee; it must override any
  // status, or the toggle in the admin dealer panel would do nothing.
  it('allows a dealer with free access and no subscription', () => {
    expect(hasPaidDealerAccess(dealer('none', true))).toBe(true);
  });

  it('allows a cancelled dealer who was then given free access', () => {
    expect(hasPaidDealerAccess(dealer('cancelled', true))).toBe(true);
  });

  // Admins pass isDealerSurfaceRole but never subscribe. Blocking them would
  // break every admin view of dealer data.
  it('allows an admin with no subscription', () => {
    expect(
      hasPaidDealerAccess({
        role: 'admin',
        subscriptionStatus: null,
        freeAccessEnabled: false,
      }),
    ).toBe(true);
  });
});

// Paying before approval is a trap: approve() resets subscription_status to
// 'none', so the dealer is charged by Stripe but locked out by us.
describe('canStartDealerCheckout', () => {
  it('allows an approved dealer', () => {
    expect(canStartDealerCheckout('dealer')).toBe(true);
  });

  it('blocks dealer_pending', () => {
    expect(canStartDealerCheckout('dealer_pending')).toBe(false);
  });

  it('blocks dealer_rejected', () => {
    expect(canStartDealerCheckout('dealer_rejected')).toBe(false);
  });

  it('blocks dealer_suspended', () => {
    expect(canStartDealerCheckout('dealer_suspended')).toBe(false);
  });

  // A dealer is still 'user' through registration step 4.
  it('blocks the default "user" role', () => {
    expect(canStartDealerCheckout('user')).toBe(false);
  });

  it('blocks a seller', () => {
    expect(canStartDealerCheckout('seller')).toBe(false);
  });

  // Admins have nothing to subscribe to.
  it('blocks an admin', () => {
    expect(canStartDealerCheckout('admin')).toBe(false);
  });

  it('blocks a null role', () => {
    expect(canStartDealerCheckout(null)).toBe(false);
  });
});
