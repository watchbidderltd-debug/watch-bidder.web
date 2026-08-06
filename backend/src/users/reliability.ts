// Dealer reliability score. Reliability % = completed deals ÷ (completed +
// counterparty-backout deals). 'no_fault' non-completions are excluded entirely
// (neutral), and backout flags that have been overturned (removedAt set) do not
// count — both exclusions happen in the SQL that produces these counts, so this
// function only sees the two counts that matter.
//
// Below RELIABILITY_MIN_DEALS counting deals the percentage is not meaningful
// (one backout would swing it wildly), so we return null and the UI shows a
// friendly "new dealer" placeholder instead of a misleading number.

export const RELIABILITY_MIN_DEALS = 3;

export interface Reliability {
  // Rounded percentage, or null when there is not enough data to be meaningful.
  percent: number | null;
  completed: number;
  backouts: number;
}

export function computeReliability(
  completed: number,
  backouts: number,
): Reliability {
  const total = completed + backouts;
  const percent =
    total < RELIABILITY_MIN_DEALS
      ? null
      : Math.round((completed / total) * 100);
  return { percent, completed, backouts };
}
