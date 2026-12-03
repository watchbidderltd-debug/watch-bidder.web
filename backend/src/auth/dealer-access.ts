// Who may use the dealer-only surfaces: search, directory, inventory, recent
// views, offers/deals and the dealer auction routes. Approved dealers and
// admins — admins matching canViewDealerProfile, the rule already used for who
// may see dealer-scoped data.
//
// Exact equality, deliberately. `role.startsWith('dealer')` (the shape in
// admin-messages.service.ts, where it classifies for display) would also admit
// 'dealer_pending', 'dealer_rejected' and 'dealer_suspended' — an unapproved
// applicant would get the paid dealer surface for free.
export function isDealerSurfaceRole(role: string | null): boolean {
  return role === 'dealer' || role === 'admin';
}

// The paywall, enforced on the server. Approval alone is not enough: the
// frontend paywall (dealer/layout.tsx) only hides pages, so without this an
// approved dealer who never paid can call the dealer routes — bidding
// included — straight through the API. Same rule as that layout: an active
// subscription, or free access granted by an admin. Admins never subscribe.
// Assumes isDealerSurfaceRole(role) already passed.
export function hasPaidDealerAccess(user: {
  role: string | null;
  subscriptionStatus: string | null;
  freeAccessEnabled: boolean | null;
}): boolean {
  if (user.role === 'admin') return true;
  return (
    user.subscriptionStatus === 'active' || user.freeAccessEnabled === true
  );
}

// Only approved dealers may start subscription checkout. approve() sets
// subscription_status to 'none', so a dealer who paid while still pending
// would be charged by Stripe yet locked out by us after approval.
export function canStartDealerCheckout(role: string | null): boolean {
  return role === 'dealer';
}
