// When may a dealer open a negotiation on another dealer's item? Kept as a pure
// function for the same reasons as its buy-now sibling: the rule gets a unit
// test without a DB, and the service and the frontend share one definition
// instead of drifting apart. Returns the reason the action is unavailable, or
// null when the dealer may offer.
//
// Deliberately says nothing about `askingPrice`. An item with no asking price is
// offerable *because* there is no figure to agree on — "price on application" is
// an invitation to negotiate. That divergence from buyNowBlockReason is the
// whole basis of the listing page's price-on-application treatment, so it is
// pinned by a test rather than left implicit.
//
// The "one pending offer per (sender, item)" rule is not here: it needs a query,
// not the row, so it stays in the service and surfaces on submit. Same split as
// buy-now's price-drift check.
export type OfferBlockReason = 'own_item' | 'unavailable';

export function offerBlockReason(params: {
  senderId: string;
  ownerId: string;
  status: string;
}): OfferBlockReason | null {
  const { senderId, ownerId, status } = params;
  if (senderId === ownerId) return 'own_item';
  if (status !== 'available') return 'unavailable';
  return null;
}
