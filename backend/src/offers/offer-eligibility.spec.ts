import { buyNowBlockReason } from './buy-now-eligibility';
import { offerBlockReason } from './offer-eligibility';

describe('offerBlockReason', () => {
  const owner = 'dealer-owner';
  const sender = 'dealer-sender';
  const base = {
    senderId: sender,
    ownerId: owner,
    status: 'available',
  };

  // The one state that shows an enabled offer action. The listing page mirrors
  // this rule to decide whether the price carries an "offers" indicator, so
  // anything that blocks here must also drop that indicator.
  it('allows offering on an available item owned by someone else', () => {
    expect(offerBlockReason(base)).toBeNull();
  });

  // Offering on your own stock would open a conversation with yourself and let
  // you accept your own offer. The owner's listing shows Edit, not an offer
  // route, so the price must not advertise one either.
  it('blocks the owner from offering on their own item', () => {
    expect(offerBlockReason({ ...base, senderId: owner })).toBe('own_item');
  });

  // Reserved keeps the offer button on screen but disabled and sold drops it
  // entirely, so on both the price module must show no offers indicator. This
  // is the rule behind the ticket's "presentation never contradicts the
  // available actions" — if this list ever grows, the indicator follows for
  // free because both read the same predicate.
  it.each(['reserved', 'sold', 'hidden'])(
    'blocks offers on a %s item',
    (status) => {
      expect(offerBlockReason({ ...base, status })).toBe('unavailable');
    },
  );

  // The two routes diverge on exactly one input, and the listing page's
  // price-on-application treatment depends on it: with no asking price there is
  // nothing to buy at, but the offer route stays open — which is what makes the
  // "Offers only" indicator a true statement rather than decoration. If someone
  // ever gates offers on a price, this fails and the treatment becomes a lie.
  it('stays open on an item with no asking price, where buy-now is blocked', () => {
    expect(
      buyNowBlockReason({
        viewerId: sender,
        ownerId: owner,
        status: 'available',
        askingPrice: null,
      }),
    ).toBe('no_price');
    expect(offerBlockReason(base)).toBeNull();
  });
});
