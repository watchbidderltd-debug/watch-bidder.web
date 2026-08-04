// Which senders of auto-closed sibling offers should be told "reserved for
// another dealer"? Everyone except the dealer the item was reserved FOR.
//
// This only bites on the buy-now path. Accepting an offer cannot close a
// sibling belonging to the same buyer, because `makeOffer` allows one pending
// offer per (sender, item). Buying at the asking price breaks that invariant:
// a dealer with a standing low offer who then buys outright would otherwise be
// notified that their own purchase went to someone else.
export function siblingsToNotify<T extends { senderId: string }>(
  closed: T[],
  buyerId: string,
): T[] {
  return closed.filter((s) => s.senderId !== buyerId);
}
