import { FileText, Camera, Shield } from 'lucide-react';

export const DEALER_FEE_RATE = parseFloat(
  process.env.NEXT_PUBLIC_DEALER_FEE_RATE ?? '0.02',
);

export const SHIP_PHASES = [
  { key: 'deal_agreed', label: 'Deal Agreed' },
  { key: 'fulfilment_selected', label: 'Fulfilment' },
  { key: 'shipping', label: 'Shipping' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'verification', label: 'Verification' },
  { key: 'payment', label: 'Payment' },
  { key: 'complete', label: 'Complete' },
];

export const MEETUP_PHASES = [
  { key: 'deal_agreed', label: 'Deal Agreed' },
  { key: 'fulfilment_selected', label: 'Fulfilment' },
  { key: 'arrange_meetup', label: 'Arrange Meetup' },
  { key: 'verify_watch', label: 'Verify & Complete' },
];

export const PRE_FULFILMENT_PHASES = [
  { key: 'deal_agreed', label: 'Deal Agreed' },
  { key: 'fulfilment_selected', label: 'Fulfilment Selected' },
];

export const PHASE_BADGE: Record<string, string> = {
  deal_agreed: 'bg-primary/10 text-primary',
  fulfilment_selected: 'bg-primary/10 text-primary',
  payment: 'bg-accent-orange/10 text-accent-orange',
  shipping: 'bg-accent-orange/10 text-accent-orange',
  delivery: 'bg-accent-orange/10 text-accent-orange',
  verification: 'bg-accent-orange/10 text-accent-orange',
  arrange_meetup: 'bg-accent-orange/10 text-accent-orange',
  verify_watch: 'bg-accent-orange/10 text-accent-orange',
  complete: 'bg-success/15 text-success',
};

// Labels must match backend easypost.provider.ts CARRIER_CODES keys
// (except 'Other', which falls back to EasyPost carrier auto-detection).
export const CARRIERS = [
  'Royal Mail',
  'Parcelforce',
  'DPD',
  'Evri',
  'DHL',
  'UPS',
  'FedEx',
  'Other',
];

export const DEALER_DISPUTE_ISSUE_CATEGORIES = [
  "Watch doesn't match the listing description",
  'Watch is not authentic / suspected counterfeit',
  'Watch arrived damaged during shipping',
  'Watch was not received',
  'Seller is unresponsive',
  'Disagreement over revised price',
  'Other',
];

export const SELLER_DISPUTE_ISSUE_CATEGORIES = [
  'Payment not received after handover',
  'Dealer refused to pay agreed price after inspection',
  'Dealer unresponsive after meetup',
  'Watch returned damaged or altered',
  'Watch not returned after rejected sale',
  'Disagreement over revised price',
  'Suspected fraudulent buyer',
  'Other',
];

export const DEALER_DISPUTE_OUTCOME_OPTIONS = [
  { value: 'full_refund', label: 'Full refund and return the watch' },
  { value: 'partial_refund', label: 'Partial refund (keep the watch)' },
  { value: 'replacement', label: 'Replacement or exchange' },
  // { value: 'heard', label: 'I just want to be heard' },
];

export const SELLER_DISPUTE_OUTCOME_OPTIONS = [
  { value: 'report_review', label: 'Report dealer for platform review' },
  { value: 'recover_watch', label: 'Recover my watch' },
  { value: 'mediation', label: 'Mediation — platform helps us settle' },
  // { value: 'heard', label: 'I just want to be heard' },
];

export const DISPUTE_STEPS = [
  { label: 'Describe', icon: FileText },
  { label: 'Evidence', icon: Camera },
  { label: 'Confirm', icon: Shield },
];

export const CARRIER_TRACKING_URL: Record<string, (n: string) => string> = {
  'Royal Mail': (n) =>
    `https://www.royalmail.com/track-your-item#/tracking-results/${n}`,
  DPD: (n) => `https://track.dpd.co.uk/search?reference=${n}`,
  DHL: (n) => `https://www.dhl.com/en/express/tracking.html?AWB=${n}`,
  UPS: (n) => `https://www.ups.com/track?tracknum=${n}`,
};
