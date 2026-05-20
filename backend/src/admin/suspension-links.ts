// D2D transactions: both parties are dealers regardless of seller_id/dealer_id columns.
// Public auctions: seller_id is a seller, dealer_id is a dealer.
export function txLinkFor(
  tx: { id: string; seller_id: string; audience: string },
  recipientId: string,
): string {
  if (tx.audience === 'dealers') return `/dealer/transactions/${tx.id}`;
  return recipientId === tx.seller_id
    ? `/seller/transactions/${tx.id}`
    : `/dealer/transactions/${tx.id}`;
}

// Link to the auction owner's view of their listing.
// D2D auctions: owner is a dealer; public auctions: owner is a seller.
export function auctionOwnerLink(auc: {
  id: string;
  audience: string;
}): string {
  return auc.audience === 'dealers'
    ? `/dealer/auctions/${auc.id}`
    : `/seller/listings/${auc.id}`;
}
