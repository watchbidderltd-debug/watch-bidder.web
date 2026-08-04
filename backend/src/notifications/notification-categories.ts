// Backend mirror of frontend/src/lib/notifications.ts typeToCategory. Kept in
// sync so a new notification type inherits preference behaviour automatically:
// add it here and to the frontend map under the same category.

export type NotificationCategory =
  | 'auctions'
  | 'transactions'
  | 'messages'
  | 'promotions'
  | 'system';

export const CATEGORIES: NotificationCategory[] = [
  'auctions',
  'transactions',
  'messages',
  'promotions',
  'system',
];

export type NotificationChannel = 'in_app' | 'email';

export const CHANNELS: NotificationChannel[] = ['in_app', 'email'];

const TYPE_CATEGORY: Record<string, NotificationCategory> = {
  // Auctions
  bid_received: 'auctions',
  bid_lost: 'auctions',
  auction_ended: 'auctions',
  auction_ending_soon: 'auctions',
  auction_closed: 'auctions',
  auction_frozen: 'auctions',
  bid_frozen: 'auctions',

  // Transactions
  bid_accepted: 'transactions',
  fulfilment_selected: 'transactions',
  payment_sent: 'transactions',
  payment_received: 'transactions',
  shipment_shipped: 'transactions',
  shipment_delivered: 'transactions',
  tracking_exception: 'transactions',
  verification_started: 'transactions',
  verification_auto_accepted: 'transactions',
  revised_price_proposed: 'transactions',
  revised_price_accepted: 'transactions',
  revised_price_rejected: 'transactions',
  meetup_proposed: 'transactions',
  meetup_accepted: 'transactions',
  meetup_declined: 'transactions',
  transaction_completed: 'transactions',
  transaction_frozen: 'transactions',
  transaction_cancelled: 'transactions',

  // Direct dealer offers / deals
  offer_received: 'transactions',
  offer_accepted: 'transactions',
  offer_declined: 'transactions',
  offer_closed: 'transactions',
  item_purchased: 'transactions',
  deal_completed: 'transactions',
  deal_cancelled: 'transactions',
  deal_dispute_raised: 'transactions',
  deal_dispute_resolved: 'transactions',
  review_prompt: 'transactions',
  review_contested: 'transactions',
  review_contest_resolved: 'transactions',
  vouch_received: 'transactions',
  vouch_backout: 'transactions',

  // Direct messages. Its own category rather than 'transactions' so a dealer
  // can mute message email without losing payment and shipping mail.
  message_received: 'messages',

  // Promotions
  promo_discount: 'promotions',

  // System
  system: 'system',
  activity_cancelled: 'system',
  activity_resumed: 'system',
};

export function typeToCategory(type: string): NotificationCategory {
  return TYPE_CATEGORY[type] ?? 'system';
}

// Account-critical types are always delivered on both channels and are never
// subject to user preferences — they are not part of the toggle matrix. Keep in
// sync with the locked rows shown on the frontend preferences screen.
export const CRITICAL_TYPES: ReadonlySet<string> = new Set([
  'dispute_resolved',
  'deal_dispute_resolved',
  'review_contest_resolved',
  'account_suspended',
  'activity_cancelled',
  'activity_resumed',
]);
