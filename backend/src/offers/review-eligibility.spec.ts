import { reviewSubject } from './review-eligibility';

describe('reviewSubject', () => {
  const owner = 'dealer-owner';
  const buyer = 'dealer-buyer';

  // Each party reviews the *other* party. If the owner's subject came back as the
  // owner, a dealer could review themselves and inflate their own reputation.
  it('returns the buyer when the owner reviews', () => {
    expect(
      reviewSubject({ viewerId: owner, ownerId: owner, buyerId: buyer }),
    ).toBe(buyer);
  });

  it('returns the owner when the buyer reviews', () => {
    expect(
      reviewSubject({ viewerId: buyer, ownerId: owner, buyerId: buyer }),
    ).toBe(owner);
  });

  // The proof-of-interaction gate: someone who is not a party to the deal has no
  // valid subject, so there is no path to review a dealer they never dealt with.
  it('returns null for a non-party viewer', () => {
    expect(
      reviewSubject({ viewerId: 'stranger', ownerId: owner, buyerId: buyer }),
    ).toBeNull();
  });
});
