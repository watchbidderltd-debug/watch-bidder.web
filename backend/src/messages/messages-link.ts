/**
 * Deep link into the recipient's own messages area.
 *
 * Sellers and dealers have separate routes for the same conversation, so a
 * notification link has to be built from the recipient's role — sending a
 * seller to /dealer/messages just bounces off the dealer layout guard. Mirrors
 * the same split the frontend makes in TransactionPage.
 *
 * Roles come from Better Auth and are prefixed: 'dealer', 'dealer_pending',
 * 'seller', 'seller_suspended', 'admin'. Anything that is not a seller lands on
 * the dealer route, which is where admins and unknown roles are least likely to
 * hit a redirect loop.
 */
export function messagesLinkForRole(
  role: string | null | undefined,
  conversationId: string,
): string {
  const base = role?.startsWith('seller')
    ? '/seller/messages'
    : '/dealer/messages';
  return `${base}?conv=${conversationId}`;
}
