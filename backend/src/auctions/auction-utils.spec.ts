import { durationToMs } from './auction-utils';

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
