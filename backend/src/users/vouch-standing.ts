// The "Established" standing that gates who may vouch for other dealers. This
// file is the *pure* decision: given a dealer's already-counted deal/vouch
// figures and the (admin-tunable) thresholds, is the dealer Established? All the
// counting — completed deals, active own backout flags, active strikes — happens
// in SQL in VouchesService; this function only weighs the numbers so the rule is
// unit-testable in isolation.
//
// Established = proven volume AND clean recent own conduct AND clean lifetime own
// conduct AND not too many live vouch strikes. Each clause exists for a distinct
// reason (see computeEstablished); collapsing any two would silently drop a real
// guard.

import { computeReliability } from './reliability';

// Defaults mirror the platform_settings registry entries of the same name, so a
// fresh install with no overrides behaves identically whether the settings row
// exists or not.
export const VOUCH_DEFAULTS = {
  minCompleted: 5,
  minReliabilityPercent: 90,
  ownFlagActiveMonths: 12,
  strikeActiveMonths: 6,
  maxActiveStrikes: 2,
  maxLiveVouches: 5,
} as const;

export interface VouchThresholds {
  minCompleted: number;
  minReliabilityPercent: number;
  maxActiveStrikes: number;
}

export interface StandingCounts {
  // Completed deals from the `deals` table — the same number shown on the
  // profile as "N deals completed". This is the volume gate. Deliberately NOT
  // the count of 'completed' reviews: a deal can complete without the
  // counterparty leaving a review, and "5 completed deals" means deals, not
  // reviews (otherwise the badge disagrees with the deal count on the profile).
  completedDeals: number;
  // Received 'completed' reviews — the reliability numerator only.
  completedReviews: number;
  // Lifetime, non-overturned backout flags received — the reliability
  // denominator (with completedReviews).
  ownBackouts: number;
  // Own backout flags received within the recent window (non-overturned). A
  // single one blocks Established outright.
  activeOwnFlags: number;
  // Strikes currently active: dealers this voucher vouched for who backed out
  // within the strike window while the vouch was live.
  activeStrikes: number;
}

// The single source of truth for "is this dealer Established?". Every clause
// gates a different failure mode:
//   1. completedDeals >= minCompleted — proven volume. Uses actual completed
//      deals so the badge threshold matches the deal count shown on the profile.
//   2. activeOwnFlags === 0 — a *recent* personal backout is disqualifying on its
//      own, no matter how good the lifetime ratio looks (a 200-deal dealer with a
//      fresh backout should not stay Established on volume alone).
//   3. reliability >= min — lifetime own conduct from reviews; old flags keep
//      weighing here even after they age out of the "active" window in clause 2.
//      This is why the two own-conduct clauses are not redundant: recent vs
//      lifetime. Reliability stays review-derived (unchanged from the public
//      score); it is a *rate*, so it correctly uses reviews, not deal volume.
//   4. activeStrikes < maxActiveStrikes — the vouch stake. Set above 1 on purpose:
//      one unlucky vouchee must not instantly cost the badge, or no rational
//      dealer would ever vouch. Strikes never touch reliability (clause 3), so a
//      bad vouch cannot masquerade as the voucher's own backout.
export function computeEstablished(
  counts: StandingCounts,
  thresholds: VouchThresholds = VOUCH_DEFAULTS,
): boolean {
  if (counts.completedDeals < thresholds.minCompleted) return false;
  if (counts.activeOwnFlags > 0) return false;
  if (counts.activeStrikes >= thresholds.maxActiveStrikes) return false;

  const { percent } = computeReliability(
    counts.completedReviews,
    counts.ownBackouts,
  );
  // Null below the reliability sample floor (< 3 reviewed deals): an unproven
  // dealer stays un-Established even with the deal volume, which is the
  // conservative, correct call.
  if (percent === null) return false;
  return percent >= thresholds.minReliabilityPercent;
}
