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
        ownerLocation: 'Bristol, UK',
      }),
    ).toEqual({ dealerName: null, dealerLocation: null });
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
        ownerLocation: 'London, UK',
      }),
    ).toEqual({
      dealerName: 'Smith & Co Watches',
      dealerLocation: 'London, UK',
    });
  });

  // An approved dealer who never filled in a business name still has to render
  // an identity — falling through to null would leave a nameless block on the
  // listing rather than degrading to their account name.
  it('falls back to the account name when no business name is set', () => {
    expect(
      ownerIdentity({
        audience: 'dealers',
        ownerName: 'John Smith',
        ownerBusinessName: null,
        ownerLocation: null,
      }),
    ).toEqual({ dealerName: 'John Smith', dealerLocation: null });
  });
});
