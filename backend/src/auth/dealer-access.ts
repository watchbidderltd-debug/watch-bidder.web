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
