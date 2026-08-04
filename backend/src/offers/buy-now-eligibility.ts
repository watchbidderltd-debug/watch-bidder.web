// When may a dealer buy an item outright at its asking price? Kept as a pure
// function so the rule can be unit-tested without a DB, and so the service and
// the frontend button share one definition instead of drifting apart. Returns
// the reason the action is unavailable, or null when the dealer may buy.
//
// `askingPrice` is compared with `== null` rather than tested for truthiness:
// a zero asking price is a real (if odd) row, and hiding the button on it while
// the backend still allowed the purchase would be a silent divergence.
export type BuyNowBlockReason = 'own_item' | 'unavailable' | 'no_price';

// Machine-readable outcome codes carried on the buy-now error body. The
// frontend branches on these to show a neutral "no longer available" or "price
// changed" panel rather than a red error box, so they must never be inferred
// from the human message — that copy is free to change.
export const ITEM_UNAVAILABLE = 'ITEM_UNAVAILABLE';
export const PRICE_CHANGED = 'PRICE_CHANGED';

export function buyNowBlockReason(params: {
  viewerId: string;
  ownerId: string;
  status: string;
  askingPrice: number | null;
}): BuyNowBlockReason | null {
  const { viewerId, ownerId, status, askingPrice } = params;
  if (viewerId === ownerId) return 'own_item';
  if (status !== 'available') return 'unavailable';
  if (askingPrice == null) return 'no_price';
  return null;
}
