// Shape returned by GET /dealer/directory — one approved, active dealer with a
// plottable location. Deliberately library-agnostic (plain lat/lng, no Leaflet
// types) so the map component — and any future swap to Google Maps — consumes
// only this.
export interface DirectoryDealer {
  dealerId: string;
  dealerName: string;
  // The dealer's registered address (user.address_formatted) — same Google
  // Places source as the coordinates, so the label matches the pin.
  dealerLocation: string | null;
  latitude: number;
  longitude: number;
  // The viewing dealer's own row — rendered as a distinct "you are here" pin and
  // kept out of the reachable-results list.
  isSelf: boolean;
}

// Month-and-year label for the dates on a dealer's profile — review dates and
// member-since. Shared so the compact quick-view and the full profile can never
// disagree about the format.
export function monthYear(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
  });
}

// A dealer's reliability score: completed deals ÷ (completed + counterparty
// backouts). `percent` is null when the dealer has too few counting deals to
// show a meaningful number (the UI then shows a "new dealer" placeholder).
export interface DealerReliability {
  percent: number | null;
  completed: number;
  backouts: number;
}

// One written review on a dealer's profile. Removed reviews are never returned.
// `reply` is the reviewed dealer's one public response (editable in place).
// `contestStatus`: 'open' while an appeal awaits admin, 'resolved' once ruled
// (upheld — removed reviews vanish instead), null when never contested.
export interface DealerReviewItem {
  id: string;
  rating: number;
  comment: string;
  outcome: 'completed' | 'no_fault' | 'backed_out';
  createdAt: string;
  reviewerId: string;
  reviewerName: string;
  reviewerImage: string | null;
  reply: string | null;
  repliedAt: string | null;
  contestStatus: 'open' | 'resolved' | null;
}

// One dealer who currently vouches for the profile's dealer. Names link to their
// own public profile.
export interface VouchedByDealer {
  dealerId: string;
  dealerName: string;
}

// Shape returned by GET /dealers/:id/profile — the public dealer "business card".
// socialLinks is keyed by SocialPlatformKey (see @/lib/social); absent keys are
// simply not rendered.
export interface DealerPublicProfileData {
  dealerId: string;
  dealerName: string;
  dealerImage: string | null;
  location: string | null;
  socialLinks: Partial<Record<string, string>>;
  reliability: DealerReliability;
  starRating: { average: number | null; count: number };
  reviews: DealerReviewItem[];
  dealVolume: number;
  // Watches this dealer currently has available — the same set the storefront
  // grid lists, so the count on a "See other items" link always matches the
  // number of tiles it opens.
  stockCount: number;
  memberSince: string | null;
  // Peer vouching. `established` gates the badge; `vouchTrackRecord` is this
  // dealer's own record as a voucher ("Vouched N · K backed out"); `vouchedBy`
  // are the dealers staking their name on this one. `viewerCanVouch` /
  // `viewerHasVouched` drive the action button (both false for non-dealers).
  established: boolean;
  vouchTrackRecord: { vouched: number; backedOut: number };
  vouchedBy: VouchedByDealer[];
  viewerCanVouch: boolean;
  viewerHasVouched: boolean;
  // Live, admin-tunable thresholds so the Established explainer shows the real
  // numbers (see VouchThresholds).
  vouchThresholds: VouchThresholds;
}

// Shape returned by GET /dealers/:id/reputation — the trust signals the listing
// page's identity block shows inline. Derived from the profile type rather than
// declared separately: the block and the quick-view read the same numbers, so
// they must not be able to drift apart.
export type DealerReputationData = Pick<
  DealerPublicProfileData,
  'dealerImage' | 'reliability' | 'starRating' | 'established' | 'stockCount'
>;

// One row in the dealer's "vouches I've given" management view
// (GET /dealer/vouches). `backedOut` is true when this vouchee has a covered
// backout flag — shown even on a live vouch. Revoked vouches stay listed as
// history.
export interface GivenVouch {
  id: string;
  voucheeId: string;
  voucheeName: string;
  createdAt: string;
  status: 'live' | 'revoked';
  backedOut: boolean;
}

// The live, admin-tunable vouch thresholds — returned with the management list
// so the "How vouching works" copy shows the real numbers, not hard-coded ones.
export interface VouchThresholds {
  minCompletedDeals: number;
  minReliabilityPercent: number;
  ownFlagActiveMonths: number;
  maxLiveVouches: number;
  strikeActiveMonths: number;
  maxActiveStrikes: number;
}

export interface GivenVouchesData {
  slotsUsed: number;
  slotsMax: number;
  // The viewer's own live standing: whether they can currently vouch, and how
  // many strikes are active (within the strike window — what the gate uses,
  // distinct from the lifetime `backedOut` flag on each row).
  established: boolean;
  activeStrikes: number;
  vouches: GivenVouch[];
  thresholds: VouchThresholds;
}
