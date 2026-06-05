// Helpers for lifecycle notifications. Links must point at the recipient's own
// role route. Auctions can be public (seller_id is a seller) or dealer-to-dealer
// (both parties are dealers), so links are audience-aware — mirroring the
// snake_case helpers in admin/suspension-links.ts for camelCase Drizzle rows.

// Whole GBP with a leading £, e.g. 1200 -> "£1,200".
export function formatGbp(amount: number): string {
  return `£${Math.round(amount).toLocaleString('en-GB')}`;
}

export function dealerBidsLink(): string {
  return '/dealer/bids';
}

// The auction owner's view of their own listing.
export function auctionOwnerLink(auction: {
  id: string;
  audience: string;
}): string {
  return auction.audience === 'dealers'
    ? `/dealer/auctions/${auction.id}`
    : `/seller/listings/${auction.id}`;
}

// A party's view of a transaction, by role position.
export function txLink(
  tx: { id: string; sellerId: string; audience: string },
  recipientId: string,
): string {
  if (tx.audience === 'dealers') return `/dealer/transactions/${tx.id}`;
  return recipientId === tx.sellerId
    ? `/seller/transactions/${tx.id}`
    : `/dealer/transactions/${tx.id}`;
}
