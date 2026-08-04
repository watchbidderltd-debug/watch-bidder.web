import { CreditCard, Gavel, MessageSquare, Settings, Tag } from "lucide-react";

export type NotificationCategory =
  | "auctions"
  | "transactions"
  | "messages"
  | "system"
  | "promotions";

// Maps every granular notification type onto one of the four filter buckets.
// Existing types keep their original bucket; unknown types fall back to system.
const TYPE_CATEGORY: Record<string, NotificationCategory> = {
  // Auctions
  bid_received: "auctions",
  bid_lost: "auctions",
  auction_ended: "auctions",
  auction_ending_soon: "auctions",
  auction_closed: "auctions",
  auction_frozen: "auctions",
  bid_frozen: "auctions",

  // Transactions
  bid_accepted: "transactions",
  fulfilment_selected: "transactions",
  payment_sent: "transactions",
  payment_received: "transactions",
  shipment_shipped: "transactions",
  shipment_delivered: "transactions",
  tracking_exception: "transactions",
  verification_started: "transactions",
  verification_auto_accepted: "transactions",
  revised_price_proposed: "transactions",
  revised_price_accepted: "transactions",
  revised_price_rejected: "transactions",
  meetup_proposed: "transactions",
  meetup_accepted: "transactions",
  meetup_declined: "transactions",
  transaction_completed: "transactions",
  transaction_frozen: "transactions",
  transaction_cancelled: "transactions",

  // Direct dealer offers / deals
  offer_received: "transactions",
  offer_accepted: "transactions",
  offer_declined: "transactions",
  offer_closed: "transactions",
  item_purchased: "transactions",
  deal_completed: "transactions",
  deal_cancelled: "transactions",
  deal_dispute_raised: "transactions",
  deal_dispute_resolved: "transactions",
  review_prompt: "transactions",
  review_contested: "transactions",
  review_contest_resolved: "transactions",
  vouch_received: "transactions",
  vouch_backout: "transactions",

  // Direct messages. Its own category rather than "transactions" so a dealer
  // can mute message email without losing payment and shipping mail.
  message_received: "messages",

  // Promotions
  promo_discount: "promotions",

  // System (suspension lifecycle)
  activity_cancelled: "system",
  activity_resumed: "system",
  system: "system",
};

export function typeToCategory(type: string): NotificationCategory {
  return TYPE_CATEGORY[type] ?? "system";
}

const CATEGORY_ICON: Record<
  NotificationCategory,
  { icon: React.ElementType; color: string }
> = {
  auctions: { icon: Gavel, color: "text-warning" },
  transactions: { icon: CreditCard, color: "text-primary" },
  messages: { icon: MessageSquare, color: "text-primary" },
  promotions: { icon: Tag, color: "text-violet-600" },
  system: { icon: Settings, color: "text-neutral-5" },
};

export function categoryIcon(category: NotificationCategory) {
  return CATEGORY_ICON[category];
}
