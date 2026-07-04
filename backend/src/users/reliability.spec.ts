import { computeReliability, RELIABILITY_MIN_DEALS } from './reliability';

describe('computeReliability', () => {
  // The whole point of the score is that backing out is the *only* thing that
  // erodes it. If a completed deal ever stopped counting as the numerator, or a
  // backout stopped counting in the denominator, the deterrent would break.
  it('is 100% when every counting deal completed', () => {
    expect(computeReliability(5, 0).percent).toBe(100);
  });

  it('drops as backouts accumulate against completions', () => {
    // 9 completed, 1 backout -> 90%. A second backout must visibly lower it.
    expect(computeReliability(9, 1).percent).toBe(90);
    expect(computeReliability(8, 2).percent).toBe(80);
  });

  it('rounds to the nearest whole percent', () => {
    // 2/3 = 66.67 -> 67. Users see a clean integer, never a long decimal.
    expect(computeReliability(2, 1).percent).toBe(67);
  });

  // A dealer with too few counting deals must not show a number a single review
  // could swing from 100% to 50% — that would misrepresent an unproven dealer.
  it('returns null below the minimum-deals threshold', () => {
    expect(computeReliability(RELIABILITY_MIN_DEALS - 1, 0).percent).toBeNull();
    expect(computeReliability(0, 0).percent).toBeNull();
  });

  it('shows a number once the threshold is reached', () => {
    expect(computeReliability(RELIABILITY_MIN_DEALS, 0).percent).toBe(100);
  });

  // Raw counts pass through unchanged so the UI can show "n deals" context; only
  // the percentage is gated by the threshold.
  it('always reports the underlying counts', () => {
    const r = computeReliability(1, 1);
    expect(r.completed).toBe(1);
    expect(r.backouts).toBe(1);
    expect(r.percent).toBeNull();
  });
});
