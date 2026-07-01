// Access rule for the public dealer profile ("business card"), kept as a pure
// function so the blind-bidding gate can be unit-tested without a DB. Dealers and
// admins may view any dealer; a seller may only view a dealer they already have a
// transaction with (created when the seller accepts that dealer's bid). Viewing
// your own card is always allowed.
export function canViewDealerProfile(params: {
  viewerId: string;
  targetId: string;
  viewerRole: string | null;
  hasTransaction: boolean;
}): boolean {
  const { viewerId, targetId, viewerRole, hasTransaction } = params;
  if (viewerId === targetId) return true;
  if (viewerRole === 'dealer' || viewerRole === 'admin') return true;
  return hasTransaction;
}
