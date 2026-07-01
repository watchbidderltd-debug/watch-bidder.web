import { canViewDealerProfile } from './dealer-profile.access';

describe('canViewDealerProfile', () => {
  const dealer = 'dealer-1';
  const seller = 'seller-1';

  // Blind bidding must hold: a seller who has not yet initiated a transaction
  // with the dealer cannot see the dealer's identity/socials. If this passes
  // for such a seller, the anonymity guarantee is broken.
  it('blocks a seller with no transaction with the dealer', () => {
    expect(
      canViewDealerProfile({
        viewerId: seller,
        targetId: dealer,
        viewerRole: 'seller',
        hasTransaction: false,
      }),
    ).toBe(false);
  });

  // Once the seller accepts the dealer's bid a transaction exists — that is the
  // point at which the dealer's card becomes visible to the seller.
  it('allows a seller once a transaction with the dealer exists', () => {
    expect(
      canViewDealerProfile({
        viewerId: seller,
        targetId: dealer,
        viewerRole: 'seller',
        hasTransaction: true,
      }),
    ).toBe(true);
  });

  // Dealers browse the directory freely — role alone grants access, no
  // transaction required.
  it('allows any dealer regardless of transaction history', () => {
    expect(
      canViewDealerProfile({
        viewerId: 'dealer-2',
        targetId: dealer,
        viewerRole: 'dealer',
        hasTransaction: false,
      }),
    ).toBe(true);
  });

  it('allows admins', () => {
    expect(
      canViewDealerProfile({
        viewerId: 'admin-1',
        targetId: dealer,
        viewerRole: 'admin',
        hasTransaction: false,
      }),
    ).toBe(true);
  });

  it('allows viewing your own card', () => {
    expect(
      canViewDealerProfile({
        viewerId: dealer,
        targetId: dealer,
        viewerRole: 'dealer',
        hasTransaction: false,
      }),
    ).toBe(true);
  });

  // A missing/unknown role is treated as an ordinary gated viewer — it must not
  // fall through to access.
  it('blocks an unknown role with no transaction', () => {
    expect(
      canViewDealerProfile({
        viewerId: 'ghost',
        targetId: dealer,
        viewerRole: null,
        hasTransaction: false,
      }),
    ).toBe(false);
  });
});
