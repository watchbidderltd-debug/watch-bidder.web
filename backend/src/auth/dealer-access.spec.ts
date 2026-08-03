import { isDealerSurfaceRole } from './dealer-access';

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
