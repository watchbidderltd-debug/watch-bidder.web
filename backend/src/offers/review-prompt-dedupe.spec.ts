import { reviewPromptDedupeKey } from './review-prompt-dedupe';

describe('reviewPromptDedupeKey', () => {
  // Hard-coded literal, not a template mirror of the implementation: this exact
  // string is also assembled in the sweep's SQL anti-join. If this expectation
  // ever changes, the SQL must change with it or a review prompt double-fires.
  // The test exists to pin that cross-boundary (JS ↔ SQL) contract.
  it('builds the exact key the SQL anti-join relies on', () => {
    expect(reviewPromptDedupeKey('deal-1', 'user-a')).toBe(
      'review_prompt:deal-1:user-a',
    );
  });

  // Both parties of one deal must each be prompted, so the key must include the
  // user — a per-deal-only key would let one party's prompt suppress the other.
  it('is distinct per party so both sides of a deal are each prompted', () => {
    expect(reviewPromptDedupeKey('deal-1', 'user-a')).not.toBe(
      reviewPromptDedupeKey('deal-1', 'user-b'),
    );
  });

  // A dealer with several deals must be prompted once per deal, not once ever,
  // so the key must include the deal id too.
  it('is distinct per deal so a party is prompted once per deal', () => {
    expect(reviewPromptDedupeKey('deal-1', 'user-a')).not.toBe(
      reviewPromptDedupeKey('deal-2', 'user-a'),
    );
  });
});
