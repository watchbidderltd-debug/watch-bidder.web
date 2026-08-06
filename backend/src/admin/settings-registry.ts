// Single source of truth for platform_settings exposed to admin UI.
//
// To add a new setting:
//   1. Append entry below (key, label, description, type, default, bounds).
//   2. Read it in code via `platformSettings.getNumber(KEY, DEFAULT)`.
//   3. UI picks it up automatically via GET /admin/settings/schema.
//
// Storage convention:
//   `defaultValue`, DB row, and backend reads always carry the **storage**
//   value — the number backend code multiplies/uses directly.
//   For `type: 'percent'`, storage is a decimal (0.02 = 2%); the UI multiplies
//   by 100 for display and divides by 100 on save.
//   For `type: 'pence'`, storage is integer pence; UI may show both pence and
//   pounds but persists pence.
//   For `type: 'number'`, no conversion — display = storage.

export type SettingType = 'number' | 'percent' | 'pence';

export interface SettingDef {
  key: string;
  label: string;
  description: string;
  defaultValue: number;
  type: SettingType;
  unit: string;
  min: number; // bounds in storage units
  max: number;
  step: number; // UI input step in display units
}

export const SETTINGS_REGISTRY: SettingDef[] = [
  {
    key: 'suspension_grace_hours',
    label: 'Suspension grace window',
    description:
      'Hours an admin has to reverse a user suspension before frozen auctions, bids, and transactions are cancelled.',
    defaultValue: 24,
    type: 'number',
    unit: 'hours',
    min: 0.01,
    max: 720,
    step: 1,
  },
  {
    key: 'verification_auto_accept_hours',
    label: 'Verification auto-accept window',
    description:
      'Hours after delivery before a transaction in verification auto-accepts and moves to payment.',
    defaultValue: 48,
    type: 'number',
    unit: 'hours',
    min: 1,
    max: 720,
    step: 1,
  },
  {
    key: 'dealer_listing_fee_pence',
    label: 'Dealer listing fee',
    description:
      'Charged when a dealer posts a dealer-to-dealer auction. Stored in pence — 5000 = £50.',
    defaultValue: 5000,
    type: 'pence',
    unit: 'pence',
    min: 0,
    max: 100000,
    step: 100,
  },
  {
    key: 'dealer_bid_min_increment_gbp',
    label: 'Dealer bid minimum increment',
    description:
      'Minimum increment (in GBP) above the current top bid on a dealer-to-dealer auction.',
    defaultValue: 100,
    type: 'number',
    unit: 'GBP',
    min: 1,
    max: 10000,
    step: 1,
  },
  {
    key: 'transaction_fee_rate',
    label: 'Transaction completion fee rate',
    description:
      'Platform fee charged to both seller and dealer at transaction completion.',
    defaultValue: 0.02, // 2%
    type: 'percent',
    unit: '%',
    min: 0,
    max: 1,
    step: 0.1,
  },
  {
    key: 'dealer_document_max_bytes',
    label: 'Dealer document max size',
    description:
      'Maximum size in bytes for each verification document uploaded by a dealer during registration. 10485760 = 10 MB.',
    defaultValue: 10 * 1024 * 1024,
    type: 'number',
    unit: 'bytes',
    min: 1024 * 1024,
    max: 100 * 1024 * 1024,
    step: 1024 * 1024,
  },
  {
    key: 'dealer_fee_rate',
    label: 'Dealer commission rate',
    description:
      'Commission deducted from the dealer payout on seller-to-dealer bids.',
    defaultValue: 0.02, // 2%
    type: 'percent',
    unit: '%',
    min: 0,
    max: 1,
    step: 0.1,
  },
  {
    key: 'vouch_min_completed_deals',
    label: 'Vouching: minimum completed deals',
    description:
      'Completed deals a dealer needs before they earn the Established badge and can vouch for others.',
    defaultValue: 5,
    type: 'number',
    unit: 'deals',
    min: 1,
    max: 100,
    step: 1,
  },
  {
    key: 'vouch_min_reliability_percent',
    label: 'Vouching: minimum reliability',
    description:
      'Lifetime reliability score a dealer needs to be Established. Stored as a whole percentage (90 = 90%).',
    defaultValue: 90,
    type: 'number',
    unit: '%',
    min: 0,
    max: 100,
    step: 1,
  },
  {
    key: 'vouch_own_flag_active_months',
    label: 'Vouching: own backout flag window',
    description:
      "How many months a dealer's own backout flag blocks them from being Established.",
    defaultValue: 12,
    type: 'number',
    unit: 'months',
    min: 1,
    max: 60,
    step: 1,
  },
  {
    key: 'vouch_strike_active_months',
    label: 'Vouching: strike window',
    description:
      'How many months a strike (a vouched dealer backing out) counts against the voucher before it expires.',
    defaultValue: 6,
    type: 'number',
    unit: 'months',
    min: 1,
    max: 60,
    step: 1,
  },
  {
    key: 'vouch_max_active_strikes',
    label: 'Vouching: strikes allowed',
    description:
      'A voucher loses the Established badge on reaching this many active strikes. 2 = one bad vouch survivable.',
    defaultValue: 2,
    type: 'number',
    unit: 'strikes',
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: 'vouch_max_live_vouches',
    label: 'Vouching: live vouch limit',
    description:
      'Maximum number of live (non-revoked) vouches one dealer can hold at a time.',
    defaultValue: 5,
    type: 'number',
    unit: 'vouches',
    min: 1,
    max: 50,
    step: 1,
  },
  {
    key: 'similar_items_min_results',
    label: 'Similar items: minimum row size',
    description:
      'Comparable listings needed before the "Similar items" row appears beneath a listing. Below this the section is hidden rather than shown half-empty. Defaults to 1 so any comparable gets a row while inventory is thin; raise it as inventory grows.',
    defaultValue: 1,
    type: 'number',
    unit: 'items',
    min: 1,
    max: 20,
    step: 1,
  },
  {
    key: 'similar_items_price_band',
    label: 'Similar items: price band',
    description:
      "How far either side of a listing's asking price another item still counts as comparable. 25% puts a £10,000 watch against £7,500–£12,500. Widen it while inventory is thin.",
    defaultValue: 0.25, // 25%
    type: 'percent',
    unit: '%',
    min: 0.01,
    max: 2,
    step: 5,
  },
  {
    key: 'listing_interest_window_days',
    label: 'Listing interest: recent window',
    description:
      'How far back a view or wishlist save still counts as recent interest on a listing. Shorter keeps the indicator meaning "right now"; longer makes it appear more often while inventory is thin. Note each dealer only keeps their 50 most recent views, so a very long window buys less than it looks like it does.',
    defaultValue: 7,
    type: 'number',
    unit: 'days',
    min: 1,
    max: 90,
    step: 1,
  },
  {
    key: 'listing_interest_min_dealers',
    label: 'Listing interest: minimum dealers',
    description:
      'Distinct other dealers who must have viewed or saved a listing inside the window before the interest indicator appears. Below this nothing is shown at all — the platform never advertises that an item has no interest. Defaults to 1 so any interest shows while inventory is thin; raise it as the dealer base grows.',
    defaultValue: 1,
    type: 'number',
    unit: 'dealers',
    min: 1,
    max: 50,
    step: 1,
  },
];
