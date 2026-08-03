import { durationToMs, ownerIdentity } from './auction-utils';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

describe('durationToMs', () => {
  // endsAt = now + durationToMs(token), so each preset must map to the exact
  // short window the seller picked — a wrong factor silently mis-times closes.
  it('maps minute presets to the right window', () => {
    expect(durationToMs('15m')).toBe(15 * MIN);
    expect(durationToMs('30m')).toBe(30 * MIN);
  });

  it('maps hour presets to the right window', () => {
    expect(durationToMs('1h')).toBe(HOUR);
    expect(durationToMs('6h')).toBe(6 * HOUR);
  });

  it('maps a custom whole-hours token to the right window', () => {
    expect(durationToMs('3h')).toBe(3 * HOUR);
    expect(durationToMs('24h')).toBe(24 * HOUR);
  });

  // Guards against a stale day-based token or the old "custom" sentinel reaching
  // the math — those must fail loudly, not be coerced to a bogus duration.
  it('rejects malformed or legacy tokens', () => {
    expect(() => durationToMs('1d')).toThrow();
    expect(() => durationToMs('custom')).toThrow();
    expect(() => durationToMs('')).toThrow();
  });
});

describe('ownerIdentity', () => {
  // Bidding on a seller's auction is blind — rival bids are anonymised to
  // "Dealer ?" elsewhere. If owner identity ever survives a 'public' audience, a
  // bidding dealer learns who listed the watch and can go around the platform.
  // The row is deliberately fully populated here: passing must depend on the
  // audience check, not on the fields happening to be null.
  it('withholds owner identity on a seller-owned auction', () => {
    expect(
      ownerIdentity({
        audience: 'public',
        ownerName: 'Jane Seller',
        ownerBusinessName: 'Jane Watches Ltd',
        ownerApprovedStatus: 'approved',
        ownerLocation: 'Bristol, UK',
      }),
    ).toEqual({
      dealerName: null,
      dealerLocation: null,
      dealerVerified: false,
    });
  });

  // The trading name is what the dealer is known by on the platform, so it wins
  // over the account name — matching how every other dealer-facing view
  // resolves a display name.
  it('prefers the business name on a dealer-to-dealer listing', () => {
    expect(
      ownerIdentity({
        audience: 'dealers',
        ownerName: 'John Smith',
        ownerBusinessName: 'Smith & Co Watches',
        ownerApprovedStatus: 'approved',
        ownerLocation: 'London, UK',
      }),
    ).toEqual({
      dealerName: 'Smith & Co Watches',
      dealerLocation: 'London, UK',
      dealerVerified: true,
    });
  });

  // An approved dealer who never filled in a business name still has to render
  // an identity — falling through to null would leave a nameless block on the
  // listing rather than degrading to their account name.
  //
  // This case is also why dealerVerified reads the application status instead of
  // treating a present business name as proof of approval: that shortcut would
  // strip the verified badge from this dealer, who is approved.
  it('falls back to the account name when no business name is set', () => {
    expect(
      ownerIdentity({
        audience: 'dealers',
        ownerName: 'John Smith',
        ownerBusinessName: null,
        ownerApprovedStatus: 'approved',
        ownerLocation: null,
      }),
    ).toEqual({
      dealerName: 'John Smith',
      dealerLocation: null,
      dealerVerified: true,
    });
  });

  // The badge claims a dealer cleared Luvore's approval. A dealer whose
  // application is pending, rejected or withdrawn joins to nothing, so the
  // status arrives null and the badge must not render. The listing itself still
  // shows — only the verification claim is withheld.
  it('marks the dealer unverified when no approved application joined', () => {
    expect(
      ownerIdentity({
        audience: 'dealers',
        ownerName: 'John Smith',
        ownerBusinessName: null,
        ownerApprovedStatus: null,
        ownerLocation: 'London, UK',
      }),
    ).toEqual({
      dealerName: 'John Smith',
      dealerLocation: 'London, UK',
      dealerVerified: false,
    });
  });
});
