import {
  computeEstablished,
  VOUCH_DEFAULTS,
  type StandingCounts,
} from './vouch-standing';

// A dealer who clears every clause — the baseline each test perturbs one field
// of, so a failure points at exactly the clause that broke.
const QUALIFIED: StandingCounts = {
  completedDeals: 5,
  completedReviews: 5,
  ownBackouts: 0,
  activeOwnFlags: 0,
  activeStrikes: 0,
};

describe('computeEstablished', () => {
  it('grants Established when every clause is satisfied', () => {
    expect(computeEstablished(QUALIFIED)).toBe(true);
  });

  // Volume gate: standing is what lets a dealer confer standing on others, so an
  // unproven dealer must never be Established however clean their record.
  it('denies below the completed-deals minimum', () => {
    expect(computeEstablished({ ...QUALIFIED, completedDeals: 4 })).toBe(false);
  });

  // The volume gate counts actual completed DEALS, not 'completed' reviews. A
  // deal can complete without the counterparty leaving a review, so a dealer
  // with 5 completed deals but only 4 completed reviews is still Established —
  // this is the case where the badge must agree with the deal count shown on the
  // profile, not the (smaller) review count.
  it('counts completed deals for volume, independent of the review count', () => {
    expect(
      computeEstablished({
        completedDeals: 5,
        completedReviews: 4,
        ownBackouts: 0,
        activeOwnFlags: 0,
        activeStrikes: 0,
      }),
    ).toBe(true);
  });

  // Reliability is still review-derived, and needs a minimum sample. A dealer
  // with the deal volume but too few reviews to prove a rate stays un-Established.
  it('denies when there are too few reviews to prove reliability', () => {
    expect(
      computeEstablished({
        completedDeals: 5,
        completedReviews: 2, // < 3-review reliability floor -> percent null
        ownBackouts: 0,
        activeOwnFlags: 0,
        activeStrikes: 0,
      }),
    ).toBe(false);
  });

  // A *recent* personal backout is disqualifying on its own. Without this clause
  // a high-volume dealer could back out today and keep the badge purely because
  // one flag barely dents a large lifetime ratio.
  it('denies on any active own backout flag, even with huge clean volume', () => {
    expect(
      computeEstablished({
        completedDeals: 500,
        completedReviews: 500,
        ownBackouts: 1,
        activeOwnFlags: 1,
        activeStrikes: 0,
      }),
    ).toBe(false);
  });

  // Lifetime own conduct is a separate gate from the recent-flag gate: an old
  // flag has aged out of `activeOwnFlags` but still drags the lifetime
  // reliability %. This is the case that proves the two own-conduct clauses are
  // not redundant.
  it('denies when lifetime reliability is below the minimum despite no active flag', () => {
    // 5 completed reviews, 1 old (aged-out) backout -> 83% < 90, flag already 0.
    expect(
      computeEstablished({
        completedDeals: 6,
        completedReviews: 5,
        ownBackouts: 1,
        activeOwnFlags: 0,
        activeStrikes: 0,
      }),
    ).toBe(false);
  });

  it('allows when lifetime reliability sits exactly on the minimum', () => {
    // 9 completed reviews, 1 old backout -> 90% == threshold.
    expect(
      computeEstablished({
        completedDeals: 10,
        completedReviews: 9,
        ownBackouts: 1,
        activeOwnFlags: 0,
        activeStrikes: 0,
      }),
    ).toBe(true);
  });

  // The vouch stake. The cutoff is above 1 so one unlucky vouchee cannot instantly
  // strip the badge — otherwise vouching is irrational and the whole feature dies.
  it('keeps Established at one strike but revokes it at the strike limit', () => {
    expect(computeEstablished({ ...QUALIFIED, activeStrikes: 1 })).toBe(true);
    expect(
      computeEstablished({
        ...QUALIFIED,
        activeStrikes: VOUCH_DEFAULTS.maxActiveStrikes,
      }),
    ).toBe(false);
  });

  // Strikes are counted separately and must never enter the reliability %: a bad
  // vouch is not the voucher's own backout. Here reliability stays 100% (0 own
  // backouts) and the dealer stays Established despite carrying a strike.
  it('does not let a strike lower the voucher own reliability', () => {
    expect(computeEstablished({ ...QUALIFIED, activeStrikes: 1 })).toBe(true);
  });

  // Admin-tunable thresholds must actually be honoured, not hard-coded.
  it('honours custom thresholds', () => {
    const strict = {
      minCompleted: 10,
      minReliabilityPercent: 95,
      maxActiveStrikes: 1,
    };
    // Passes defaults but fails the stricter completed-deals bar.
    expect(computeEstablished(QUALIFIED, strict)).toBe(false);
    // One strike is now over the limit.
    expect(
      computeEstablished(
        {
          ...QUALIFIED,
          completedDeals: 10,
          completedReviews: 10,
          activeStrikes: 1,
        },
        strict,
      ),
    ).toBe(false);
    expect(
      computeEstablished(
        { ...QUALIFIED, completedDeals: 10, completedReviews: 10 },
        strict,
      ),
    ).toBe(true);
  });
});
