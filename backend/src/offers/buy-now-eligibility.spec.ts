import { buyNowBlockReason } from './buy-now-eligibility';

describe('buyNowBlockReason', () => {
  const owner = 'dealer-owner';
  const viewer = 'dealer-viewer';
  const base = {
    viewerId: viewer,
    ownerId: owner,
    status: 'available',
    askingPrice: 12500,
  };

  // The one state that shows the purchase action. Everything else must block,
  // because a deal record is created the instant this succeeds.
  it('allows buying an available, priced item owned by someone else', () => {
    expect(buyNowBlockReason(base)).toBeNull();
  });

  // Buying from yourself would reserve your own stock and open a conversation
  // with yourself, then leave you eligible to review yourself off that deal.
  it('blocks the owner from buying their own item', () => {
    expect(buyNowBlockReason({ ...base, viewerId: owner })).toBe('own_item');
  });

  // A reserved item already has a deal in flight, and sold/hidden items are off
  // the market entirely — none of them may be sold a second time.
  it.each(['reserved', 'sold', 'hidden'])('blocks a %s item', (status) => {
    expect(buyNowBlockReason({ ...base, status })).toBe('unavailable');
  });

  // "Price on application" is an invitation to negotiate, not a price. There is
  // no figure to agree, so the purchase action has nothing to confirm.
  it('blocks an item with no asking price', () => {
    expect(buyNowBlockReason({ ...base, askingPrice: null })).toBe('no_price');
  });

  // Pins the `== null` comparison rather than a falsiness check. A zero asking
  // price is a real row the backend would happily sell; hiding the button on it
  // would put the frontend and the service into silent disagreement.
  it('treats a zero asking price as a price, not a missing one', () => {
    expect(buyNowBlockReason({ ...base, askingPrice: 0 })).toBeNull();
  });
});
