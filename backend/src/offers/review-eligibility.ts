// Who may a deal party review? Kept as a pure function so the review gate can be
// unit-tested without a DB. Only the two parties of a deal may leave a review, and
// the only valid subject is the counterparty — you can never review yourself, and a
// non-party has no path to review at all. Returns the subject (counterparty) id when
// the viewer is a party, or null when the viewer is not part of the deal.
export function reviewSubject(params: {
  viewerId: string;
  ownerId: string;
  buyerId: string;
}): string | null {
  const { viewerId, ownerId, buyerId } = params;
  if (viewerId === ownerId) return buyerId;
  if (viewerId === buyerId) return ownerId;
  return null;
}
