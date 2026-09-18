import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  jsonb,
  numeric,
  index,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// Better Auth user table — camelCase column names match Better Auth's convention
export const userTable = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull().default(''),
  // Profile picture URL (public S3 bucket). Better-Auth-managed column, declared
  // here so backend reads/writes can reference it.
  image: text('image'),
  phone: text('phone'),
  postalCode: text('postalCode'),
  postalArea: text('postalArea'),
  // Tracks incomplete registration: 'seller_4'|'seller_5'|'dealer_4'|'dealer_5' — null when done
  registrationStep: text('registrationStep'),
  // Dealer address from Google Places (nullable — populated via dealer profile)
  addressFormatted: text('address_formatted'),
  addressPlaceId: varchar('address_place_id', { length: 255 }),
  addressLatitude: numeric('address_latitude', { precision: 9, scale: 6 }),
  addressLongitude: numeric('address_longitude', { precision: 9, scale: 6 }),
  // Dealer website + social links for the public dealer profile. Optional; keyed
  // by platform (website|trustpilot|instagram|facebook|x|youtube). Null until set.
  socialLinks: jsonb('social_links').$type<Record<string, string>>(),
  // Stripe payment (sellers): set at first bid acceptance, reused thereafter
  stripeCustomerId: text('stripe_customer_id'),
  stripePaymentMethodId: text('stripe_payment_method_id'),
  stripeCardLast4: text('stripe_card_last4'),
  stripeCardBrand: text('stripe_card_brand'),
  // Dealer subscription — null until admin approves, then 'none'|'active'|'past_due'|'cancelled'
  subscriptionStatus: text('subscription_status'),
  stripeSubscriptionId: text('stripe_subscription_id'),
  // Admin-granted free access — bypasses subscription paywall; commission fees still apply
  freeAccessEnabled: boolean('free_access_enabled').notNull().default(false),
  freeAccessNote: text('free_access_note'),
  // Suspension — non-null means dealer is suspended; deadline set at suspension time
  suspendedAt: timestamp('suspended_at'),
  suspensionDeadlineAt: timestamp('suspension_deadline_at'),
  // Account deletion — non-null means the account was deleted and anonymised
  deletedAt: timestamp('deleted_at'),
  // Reputation — count of "backed out" reviews received; read by the reliability score.
  backoutCount: integer('backout_count').notNull().default(0),
});

export const dealerApplicationsTable = pgTable('dealer_applications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .references(() => userTable.id, { onDelete: 'cascade' }),
  businessName: text('business_name').notNull(),
  businessCity: text('business_city').notNull(),
  addressFormatted: text('address_formatted').notNull(),
  addressPlaceId: varchar('address_place_id', { length: 255 }).notNull(),
  status: text('status').notNull().default('pending'), // "draft"|"pending"|"approved"|"rejected"
  submittedAt: timestamp('submitted_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Verification documents uploaded during dealer registration.
// One row per file; stored in private S3 bucket, accessed via signed URLs.
export const dealerDocumentsTable = pgTable(
  'dealer_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dealerApplicationId: uuid('dealer_application_id')
      .notNull()
      .references(() => dealerApplicationsTable.id, { onDelete: 'cascade' }),
    // 'company_registration'|'business_address_proof'|'director_id'|'legacy'
    documentType: text('document_type').notNull(),
    originalFilename: text('original_filename').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    uploadedAt: timestamp('uploaded_at').notNull().defaultNow(),
  },
  (t) => [
    index('dealer_documents_app_type_idx').on(
      t.dealerApplicationId,
      t.documentType,
    ),
  ],
);

// Better Auth session table — used by AuthGuard for session lookup
// Better Auth uses camelCase column names (no snake_case conversion)
export const sessionTable = pgTable('session', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  userId: text('userId')
    .notNull()
    .references(() => userTable.id),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').notNull(),
  updatedAt: timestamp('updatedAt').notNull(),
});

export const auctionsTable = pgTable(
  'auctions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: text('seller_id')
      .notNull()
      .references(() => userTable.id),

    // Watch identity
    brand: text('brand').notNull(),
    model: text('model').notNull(),
    reference: text('reference').notNull().default(''),
    serial: text('serial').notNull().default(''),
    year: text('year').notNull().default(''),

    // Condition
    condition: text('condition').notNull(),
    hasBox: boolean('has_box').notNull().default(false),
    hasPapers: boolean('has_papers').notNull().default(false),
    description: text('description').notNull().default(''),

    // Valuation
    aiValuationMin: integer('ai_valuation_min').notNull(),
    aiValuationMax: integer('ai_valuation_max').notNull(),

    // Optional non-binding guide price set by the seller (whole GBP; null =
    // not provided, hidden from dealers). Does not constrain bidding.
    expectedPrice: integer('expected_price'),

    // Auction config
    duration: text('duration').notNull(), // "15m"|"30m"|"1h"|"6h" or custom "{N}h"
    // Deprecated: unused since durations moved to minutes/hours (custom is
    // encoded directly in `duration` as "{N}h"). Kept to avoid a migration.
    customDays: integer('custom_days').notNull().default(0),
    endsAt: timestamp('ends_at').notNull(),

    // Fulfilment
    fulfilmentShip: boolean('fulfilment_ship').notNull().default(false),
    fulfilmentMeetup: boolean('fulfilment_meetup').notNull().default(false),

    // Photos: array of S3 URLs
    photos: jsonb('photos').notNull().$type<string[]>(),

    // Dealer distance filter (null = no limit)
    dealerRadiusMiles: integer('dealer_radius_miles'),
    sellerLatitude: numeric('seller_latitude', { precision: 9, scale: 6 }),
    sellerLongitude: numeric('seller_longitude', { precision: 9, scale: 6 }),

    // Audience: 'public' = seller-to-dealer, 'dealers' = dealer-to-dealer
    audience: text('audience').notNull().default('public'),

    // Lifecycle
    status: text('status').notNull().default('active'), // "active"|"ended"|"sold"|"frozen"|"cancelled"
    cancellationReason: text('cancellation_reason'), // e.g. "auction_owner_suspended"

    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('auctions_seller_location_idx').on(
      t.sellerLatitude,
      t.sellerLongitude,
    ),
  ],
);

// Anonymous "upload a photo" landing funnel: everything captured before an
// account exists, held against an opaque handle (the row id) that travels in a
// URL. No FK — genuinely pre-account. Read via GET /funnel-drafts/:handle and
// folded into a real auction at POST /auctions via `draftHandle`; swept up by
// FunnelDraftSweepService once past expiresAt.
export const funnelDraftsTable = pgTable('funnel_drafts', {
  id: uuid('id').primaryKey().defaultRandom(),

  brand: text('brand').notNull().default(''),
  model: text('model').notNull().default(''),
  reference: text('reference').notNull().default(''),
  serial: text('serial').notNull().default(''),
  year: text('year').notNull().default(''),

  condition: text('condition').notNull().default('Excellent'),
  hasBox: boolean('has_box').notNull().default(false),
  hasPapers: boolean('has_papers').notNull().default(false),
  description: text('description').notNull().default(''),

  aiValuationMin: integer('ai_valuation_min').notNull().default(0),
  aiValuationMax: integer('ai_valuation_max').notNull().default(0),

  photos: jsonb('photos').notNull().$type<string[]>(),

  createdAt: timestamp('created_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
});

// Persistent per-dealer inventory of watches, distinct from time-limited
// auctions. Items never expire; the dealer controls availability. Visible to
// other dealers only when status = 'available'. Dealer-to-dealer surface only.
export const dealerInventoryTable = pgTable(
  'dealer_inventory',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dealerId: text('dealer_id')
      .notNull()
      .references(() => userTable.id),

    // Watch identity
    brand: text('brand').notNull(),
    model: text('model').notNull(),
    reference: text('reference').notNull().default(''),
    serial: text('serial').notNull().default(''),
    year: text('year').notNull().default(''),

    // Condition
    condition: text('condition').notNull(),
    hasBox: boolean('has_box').notNull().default(false),
    hasPapers: boolean('has_papers').notNull().default(false),
    description: text('description').notNull().default(''),

    // Optional asking price (whole GBP; null = price on application / hidden)
    askingPrice: integer('asking_price'),

    // Photos: array of S3 URLs
    photos: jsonb('photos').notNull().$type<string[]>(),

    // Availability — only 'available' is shown to other dealers
    status: text('status').notNull().default('available'), // "available"|"reserved"|"sold"|"hidden"

    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [index('dealer_inventory_dealer_status_idx').on(t.dealerId, t.status)],
);

// A dealer's saved/wishlisted inventory items from other dealers. The favourite
// is pinned to the live item — if the owner hard-deletes the item the row
// cascades away; status changes (sold/reserved/hidden) keep the row so the
// wishlist can flag it as unavailable.
export const dealerInventoryFavouritesTable = pgTable(
  'dealer_inventory_favourites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dealerId: text('dealer_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => dealerInventoryTable.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [
    unique('dealer_inventory_favourites_dealer_item_uniq').on(
      t.dealerId,
      t.itemId,
    ),
    index('dealer_inventory_favourites_dealer_idx').on(t.dealerId),
    // Item-first: counting who saved one listing, for the recent-interest
    // badge. The dealer-keyed indexes above cannot serve it.
    index('dealer_inventory_favourites_item_idx').on(t.itemId),
  ],
);

// Lightweight per-dealer history of item detail pages the dealer opened, used
// for the "Recently viewed" dashboard row. Polymorphic across auctions and
// inventory: `itemId` has no FK (it points at either table depending on
// `itemType`), so a hard-deleted item just falls out of the hydration join.
// The unique key lets a re-view upsert `viewedAt` instead of inserting a dup.
export const dealerRecentViewsTable = pgTable(
  'dealer_recent_views',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dealerId: text('dealer_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    itemType: text('item_type').notNull(), // "auction"|"inventory"
    itemId: uuid('item_id').notNull(),
    viewedAt: timestamp('viewed_at').notNull().defaultNow(),
  },
  (t) => [
    unique('dealer_recent_views_dealer_item_uniq').on(
      t.dealerId,
      t.itemType,
      t.itemId,
    ),
    index('dealer_recent_views_dealer_viewed_idx').on(t.dealerId, t.viewedAt),
    // Item-first: counting distinct dealers who opened one listing, for the
    // recent-interest badge. The dealer-keyed index above cannot serve it.
    index('dealer_recent_views_item_idx').on(t.itemType, t.itemId),
  ],
);

// Direct (non-auction) offers a dealer makes on another dealer's inventory
// item. Completion happens off-platform; an accepted offer spawns a `deals` row.
// `ownerId` is denormalised from the item so "offers I've received" is a cheap
// indexed lookup that survives the item being hard-deleted (offers cascade out).
export const inventoryOffersTable = pgTable(
  'inventory_offers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => dealerInventoryTable.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => userTable.id),
    senderId: text('sender_id')
      .notNull()
      .references(() => userTable.id),
    amount: integer('amount').notNull(), // offered price, whole GBP
    message: text('message'),
    // "pending"|"accepted"|"declined"|"withdrawn". Only one offer per item can
    // reach 'accepted'; siblings are auto-declined on acceptance.
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('inventory_offers_owner_status_idx').on(t.ownerId, t.status),
    index('inventory_offers_sender_status_idx').on(t.senderId, t.status),
    index('inventory_offers_item_status_idx').on(t.itemId, t.status),
  ],
);

// A lightweight record of an agreed deal, created when an offer is accepted.
// The platform does NOT handle payment/shipping — completion is off-platform.
// Messaging and deal disputes attach here. Watch identity is snapshotted so the
// deal (and its dispute history) survives the underlying item being deleted.
export const dealsTable = pgTable(
  'deals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    offerId: uuid('offer_id').references(() => inventoryOffersTable.id, {
      onDelete: 'set null',
    }),
    itemId: uuid('item_id').references(() => dealerInventoryTable.id, {
      onDelete: 'set null',
    }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => userTable.id),
    buyerId: text('buyer_id')
      .notNull()
      .references(() => userTable.id),
    agreedPrice: integer('agreed_price').notNull(), // whole GBP
    // Snapshot of the item at acceptance time, for display after deletion.
    brand: text('brand').notNull(),
    model: text('model').notNull(),
    reference: text('reference').notNull().default(''),
    conversationId: uuid('conversation_id').references(
      () => conversationsTable.id,
      { onDelete: 'set null' },
    ),
    // "accepted"|"completed"|"cancelled" — owner-driven, both off-platform.
    status: text('status').notNull().default('accepted'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('deals_owner_idx').on(t.ownerId),
    index('deals_buyer_idx').on(t.buyerId),
  ],
);

// Disputes raised against an accepted deal. Kept separate from the
// auction-transaction `disputes` table: deals have no fees/fulfilment, so
// admin resolution is purely informational (mark resolved + note). Either
// dealer can file; admin reviews with the full conversation history.
export const dealDisputesTable = pgTable('deal_disputes', {
  id: uuid('id').primaryKey().defaultRandom(),
  dealId: uuid('deal_id')
    .notNull()
    .references(() => dealsTable.id, { onDelete: 'cascade' }),
  submitterId: text('submitter_id')
    .notNull()
    .references(() => userTable.id),
  issueCategory: text('issue_category').notNull(),
  description: text('description').notNull(),
  preferredOutcome: text('preferred_outcome').notNull(),
  evidenceUrls: jsonb('evidence_urls').$type<string[]>().notNull().default([]),
  additionalNotes: text('additional_notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  // Admin workflow — mirrors disputesTable so the admin UI feels identical.
  status: text('status').notNull().default('open'), // 'open'|'resolved'
  claimedBy: text('claimed_by'), // admin user id
  claimedAt: timestamp('claimed_at'),
  internalNotes: jsonb('internal_notes')
    .$type<
      { text: string; adminId: string; adminName: string; createdAt: string }[]
    >()
    .notNull()
    .default([]),
  resolvedAt: timestamp('resolved_at'),
  resolutionNote: text('resolution_note'),
  resolvedBy: text('resolved_by'), // admin name
});

// A review left by one party of a deal about the other. Generic reviewer→subject
// shape (tied to a deal) so a later seller→dealer variant reuses it unchanged.
// Exactly one review per reviewer per deal (unique constraint). A 'backed_out'
// outcome also bumps the subject's userTable.backoutCount.
export const reviewsTable = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dealId: uuid('deal_id')
      .notNull()
      .references(() => dealsTable.id, { onDelete: 'cascade' }),
    reviewerId: text('reviewer_id')
      .notNull()
      .references(() => userTable.id),
    subjectId: text('subject_id')
      .notNull()
      .references(() => userTable.id),
    rating: integer('rating').notNull(), // 1–5
    comment: text('comment').notNull(),
    outcome: text('outcome').notNull(), // 'completed'|'no_fault'|'backed_out'
    createdAt: timestamp('created_at').notNull().defaultNow(),
    // The subject's one public reply, shown inline beneath the review. Editable
    // (overwritten in place); repliedAt tracks the latest edit.
    reply: text('reply'),
    repliedAt: timestamp('replied_at'),
    // Set when an admin removes the review after a contest. A removed review no
    // longer counts toward the reliability score or star rating and is hidden
    // from the profile.
    removedAt: timestamp('removed_at'),
  },
  (t) => [
    unique('reviews_deal_reviewer_uniq').on(t.dealId, t.reviewerId),
    index('reviews_subject_idx').on(t.subjectId),
  ],
);

// A reviewed dealer's appeal against a review (including a backed_out flag —
// a backout flag IS a review row with outcome='backed_out', so one mechanism
// covers both). One contest per review, ever: the admin ruling is final.
// Admin-workflow columns mirror dealDisputesTable so the moderation UI can
// reuse the same claim/notes/resolve pattern. While status='open' the review
// keeps counting; a 'removed' outcome sets reviews.removedAt, which every
// score already honours.
export const reviewContestsTable = pgTable(
  'review_contests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reviewId: uuid('review_id')
      .notNull()
      .references(() => reviewsTable.id, { onDelete: 'cascade' }),
    submitterId: text('submitter_id')
      .notNull()
      .references(() => userTable.id),
    reason: text('reason').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    status: text('status').notNull().default('open'), // 'open'|'resolved'
    outcome: text('outcome'), // null while open, then 'upheld'|'removed'
    claimedBy: text('claimed_by'), // admin user id
    claimedAt: timestamp('claimed_at'),
    internalNotes: jsonb('internal_notes')
      .$type<
        {
          text: string;
          adminId: string;
          adminName: string;
          createdAt: string;
        }[]
      >()
      .notNull()
      .default([]),
    resolvedAt: timestamp('resolved_at'),
    resolutionNote: text('resolution_note'),
    resolvedBy: text('resolved_by'), // admin name
  },
  (t) => [unique('review_contests_review_uniq').on(t.reviewId)],
);

// A deal party's dismissal of the "leave a review" prompt for one concluded
// deal. One row = "stop nudging this user about this deal" — distinct from
// leaving a review (which lands in reviewsTable). Only silences the standing
// dashboard nudge; the one-shot notification is deduped separately via
// notifications.dedupe_key. Per (deal, user), so each party dismisses alone.
export const reviewPromptDismissalsTable = pgTable(
  'review_prompt_dismissals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    dealId: uuid('deal_id')
      .notNull()
      .references(() => dealsTable.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    dismissedAt: timestamp('dismissed_at').notNull().defaultNow(),
  },
  (t) => [
    unique('review_prompt_dismissals_deal_user_uniq').on(t.dealId, t.userId),
  ],
);

// An established dealer publicly vouches for another dealer — a two-sided
// reputation stake (see the vouching feature). The voucher gets a public
// "Vouched by" badge on the vouchee's profile; if the vouchee later gets an
// upheld backout flag while this vouch is live, the voucher takes a "strike"
// against their Established standing.
//
// Nothing about the stake is stored here beyond the two timestamps: a strike is
// derived by joining a live/covered vouch to the vouchee's backed_out reviews
// (createdAt within [vouch.createdAt, vouch.revokedAt)). Revoking sets revokedAt
// (stops FUTURE exposure) but never erases a strike already covered by the live
// window — a dealer cannot dodge a hit by revoking after trouble appears.
//
// The partial-unique index enforces at most one *live* vouch per (voucher,
// vouchee): a revoked row keeps its history, and a fresh vouch after revoking
// simply inserts a new row.
export const dealerVouchesTable = pgTable(
  'dealer_vouches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    voucherId: text('voucher_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    voucheeId: text('vouchee_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    revokedAt: timestamp('revoked_at'),
  },
  (t) => [
    uniqueIndex('dealer_vouches_live_uniq')
      .on(t.voucherId, t.voucheeId)
      .where(sql`${t.revokedAt} is null`),
    index('dealer_vouches_vouchee_idx').on(t.voucheeId),
    index('dealer_vouches_voucher_idx').on(t.voucherId),
  ],
);

export const bidsTable = pgTable(
  'bids',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    auctionId: uuid('auction_id')
      .notNull()
      .references(() => auctionsTable.id),
    dealerId: text('dealer_id')
      .notNull()
      .references(() => userTable.id),
    amount: integer('amount').notNull(), // gross bid (dealer's total cost), whole GBP
    status: text('status').notNull().default('active'), // "active"|"accepted"|"declined"|"frozen"|"cancelled"
    cancellationReason: text('cancellation_reason'), // e.g. "bidder_suspended"
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [unique('bids_auction_dealer_uniq').on(t.auctionId, t.dealerId)],
);

export const transactionsTable = pgTable('transactions', {
  id: uuid('id').primaryKey().defaultRandom(),
  auctionId: uuid('auction_id')
    .notNull()
    .references(() => auctionsTable.id),
  sellerId: text('seller_id')
    .notNull()
    .references(() => userTable.id),
  dealerId: text('dealer_id')
    .notNull()
    .references(() => userTable.id),
  bidId: uuid('bid_id')
    .notNull()
    .references(() => bidsTable.id),
  amount: integer('amount').notNull(),
  status: text('status').notNull().default('pending'),
  fulfilmentMethod: text('fulfilment_method'), // 'ship'|'meetup'
  paymentStatus: text('payment_status'), // 'sent'|'received'
  trackingCarrier: text('tracking_carrier'),
  trackingNumber: text('tracking_number'),
  trackingProviderId: text('tracking_provider_id'),
  trackingStatus: text('tracking_status'), // normalised: pre_transit|in_transit|out_for_delivery|delivered|exception
  trackingError: text('tracking_error'), // registration failure surfaced to seller
  shippedAt: timestamp('shipped_at'),
  deliveredAt: timestamp('delivered_at'),
  disputeRaisedAt: timestamp('dispute_raised_at'),
  autoAcceptedAt: timestamp('auto_accepted_at'),
  meetupProposal: jsonb('meetup_proposal').$type<{
    location: string;
    dateTime: string;
    proposedBy: string;
    status: string;
  } | null>(),
  revisedPriceProposal: jsonb('revised_price_proposal').$type<{
    amount: number;
    reason: string;
    photoUrls: string[];
    proposedAt: string;
    status: 'pending' | 'withdrawn';
  } | null>(),
  meetupDetails: jsonb('meetup_details').$type<{
    location: string;
    dateTime: string;
  } | null>(),
  frozenFromStatus: text('frozen_from_status'),
  cancellationReason: text('cancellation_reason'), // e.g. "counterparty_suspended"
  verificationTimerPausedAt: timestamp('verification_timer_paused_at'),
  verificationTimerPausedMs: integer('verification_timer_paused_ms')
    .notNull()
    .default(0),
  verifiedAt: timestamp('verified_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const disputesTable = pgTable('disputes', {
  id: uuid('id').primaryKey().defaultRandom(),
  transactionId: uuid('transaction_id')
    .notNull()
    .references(() => transactionsTable.id, { onDelete: 'cascade' }),
  submitterId: text('submitter_id')
    .notNull()
    .references(() => userTable.id),
  issueCategory: text('issue_category').notNull(),
  description: text('description').notNull(),
  preferredOutcome: text('preferred_outcome').notNull(),
  evidenceUrls: jsonb('evidence_urls').$type<string[]>().notNull().default([]),
  additionalNotes: text('additional_notes'),
  // 'verification_rejection'|'mid_transaction' — set at filing time
  disputeType: text('dispute_type').notNull().default('mid_transaction'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  // Admin workflow
  status: text('status').notNull().default('open'), // 'open'|'resolved'
  claimedBy: text('claimed_by'), // admin user id
  claimedAt: timestamp('claimed_at'),
  internalNotes: jsonb('internal_notes')
    .$type<
      { text: string; adminId: string; adminName: string; createdAt: string }[]
    >()
    .notNull()
    .default([]),
  resolvedAt: timestamp('resolved_at'),
  resolutionOutcome: text('resolution_outcome'), // 'update_price'|'keep_price'|'cancel'
  resolutionNote: text('resolution_note'),
  resolvedBy: text('resolved_by'), // admin name
  resolutionPrice: integer('resolution_price'),
});

export const conversationsTable = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    participantKey: text('participant_key').notNull(),
    userAId: text('user_a_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    userBId: text('user_b_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    unique('conversations_participant_key_uniq').on(t.participantKey),
    index('conversations_user_a_idx').on(t.userAId),
    index('conversations_user_b_idx').on(t.userBId),
  ],
);

export const messagesTable = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversationsTable.id, { onDelete: 'cascade' }),
    senderId: text('sender_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    receiverId: text('receiver_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    type: text('type').notNull().default('text'),
    metadata: jsonb('metadata').$type<Record<string, unknown> | null>(),
    read: boolean('read').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('messages_conversation_created_idx').on(
      t.conversationId,
      t.createdAt,
    ),
    index('messages_receiver_read_idx').on(t.receiverId, t.read),
    index('messages_sender_idx').on(t.senderId),
  ],
);

export const auctionEventsTable = pgTable('auction_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  auctionId: uuid('auction_id')
    .notNull()
    .references(() => auctionsTable.id, { onDelete: 'cascade' }),
  event: text('event').notNull(), // 'frozen'|'resumed'|'cancelled'
  actor: text('actor').notNull(), // 'system'|'seller'|'dealer'
  description: text('description').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const transactionEventsTable = pgTable('transaction_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  transactionId: uuid('transaction_id')
    .notNull()
    .references(() => transactionsTable.id, { onDelete: 'cascade' }),
  event: text('event').notNull(),
  actor: text('actor').notNull(), // 'seller'|'dealer'|'system'
  description: text('description').notNull(),
  visibleTo: text('visible_to'), // null = both parties, 'seller'|'dealer' = party-only
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const transactionTrackingEventsTable = pgTable(
  'transaction_tracking_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => transactionsTable.id, { onDelete: 'cascade' }),
    status: text('status').notNull(), // normalised tracking status
    description: text('description').notNull(),
    occurredAt: timestamp('occurred_at').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [
    unique('transaction_tracking_events_dedupe_uniq').on(
      t.transactionId,
      t.status,
      t.occurredAt,
    ),
  ],
);

export const pendingFeesTable = pgTable('pending_fees', {
  id: uuid('id').primaryKey().defaultRandom(),
  transactionId: uuid('transaction_id')
    .notNull()
    .references(() => transactionsTable.id, { onDelete: 'cascade' }),
  party: text('party').notNull(), // 'seller'|'dealer'
  amount: integer('amount').notNull(), // fee in pence (GBP minor units)
  stripeError: text('stripe_error'),
  status: text('status').notNull().default('pending'), // 'pending'|'failed'
  attemptCount: integer('attempt_count').notNull().default(0),
  nextRetryAt: timestamp('next_retry_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// Successful platform-fee charges, recorded on completion (and on retry
// success). One row per charged party. Source of truth for platform revenue —
// pendingFeesTable only holds unpaid (pending/failed) fees.
export const feeChargesTable = pgTable(
  'fee_charges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => transactionsTable.id, { onDelete: 'cascade' }),
    party: text('party').notNull(), // 'seller'|'dealer'
    amountPence: integer('amount_pence').notNull(),
    chargedAt: timestamp('charged_at').notNull().defaultNow(),
  },
  (t) => [index('fee_charges_charged_at_idx').on(t.chargedAt)],
);

export const platformSettingsTable = pgTable('platform_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const listingFeePromotionsTable = pgTable('listing_fee_promotions', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  discountPercent: integer('discount_percent').notNull(), // 1–100; 100 = free listing
  windowStart: timestamp('window_start').notNull(),
  windowEnd: timestamp('window_end').notNull(),
  notificationMessage: text('notification_message').notNull(),
  emailEnabled: boolean('email_enabled').notNull().default(false),
  notificationSentAt: timestamp('notification_sent_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const listingFeesTable = pgTable('listing_fees', {
  id: uuid('id').primaryKey().defaultRandom(),
  auctionId: uuid('auction_id')
    .notNull()
    .references(() => auctionsTable.id),
  dealerId: text('dealer_id')
    .notNull()
    .references(() => userTable.id),
  promoId: uuid('promo_id').references(() => listingFeePromotionsTable.id, {
    onDelete: 'set null',
  }),
  amountPence: integer('amount_pence').notNull(),
  // null when listing fee is fully waived by a promo
  stripePaymentIntentId: text('stripe_payment_intent_id'),
  paidAt: timestamp('paid_at').notNull().defaultNow(),
});

export const notificationsTable = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    message: text('message').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    read: boolean('read').notNull().default(false),
    // Dedupe-only row: kept so the dedupeKey/anti-join idempotency guard holds
    // even when the recipient muted in-app for this category, but hidden from
    // the notifications list and unread count.
    suppressed: boolean('suppressed').notNull().default(false),
    // Optional idempotency fingerprint, e.g. `promo:{promoId}:{userId}`.
    // Unique so a retry or a second backend cannot insert the same one twice.
    // NULL = no dedup needed (Postgres treats NULLs as distinct).
    dedupeKey: text('dedupe_key'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (t) => [unique('notifications_dedupe_key_uniq').on(t.dedupeKey)],
);

// Per-user notification delivery preferences, keyed by category × channel.
// Only stores rows the user has changed; an absent (category, channel) row
// means the default — on. So new users need no seeding and the matrix defaults
// to all-on. Account-critical types bypass this table entirely.
export const notificationPreferencesTable = pgTable(
  'notification_preferences',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => userTable.id, { onDelete: 'cascade' }),
    category: text('category').notNull(), // 'auctions'|'transactions'|'promotions'|'system'
    channel: text('channel').notNull(), // 'in_app'|'email'
    enabled: boolean('enabled').notNull().default(true),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    unique('notification_preferences_user_cat_chan_uniq').on(
      t.userId,
      t.category,
      t.channel,
    ),
  ],
);

export const ukPostcodesTable = pgTable('uk_postcodes', {
  postcode: varchar('postcode', { length: 8 }).primaryKey(), // "SW1A1AA"
  postcodeDisplay: varchar('postcode_display', { length: 8 }).notNull(), // "SW1A 1AA"
  latitude: numeric('latitude', { precision: 9, scale: 6 }).notNull(),
  longitude: numeric('longitude', { precision: 9, scale: 6 }).notNull(),
  status: varchar('status', { length: 12 }).notNull().default('live'), // "live"|"terminated"
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const userSuspensionsTable = pgTable('user_suspensions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .references(() => userTable.id),
  adminId: text('admin_id').notNull(),
  suspendedAt: timestamp('suspended_at').notNull().defaultNow(),
  suspensionDeadlineAt: timestamp('suspension_deadline_at').notNull(),
  liftedAt: timestamp('lifted_at'), // set only on admin reversal
  outcome: text('outcome'), // null = open, 'reversed' = admin lifted, 'expired' = sweep cancelled items
});

// Single-row table (id=1) tracking ONSPD import state
export const onspdMetaTable = pgTable('onspd_meta', {
  id: integer('id').primaryKey().default(1),
  release: varchar('release', { length: 10 }), // "2026-05" — last successful
  importedAt: timestamp('imported_at'), // last successful import
  rowCount: integer('row_count'), // rows from last successful import
  lastRunAt: timestamp('last_run_at'), // last attempt
  lastRunStatus: varchar('last_run_status', { length: 10 }), // "success"|"failed"
  lastRunError: text('last_run_error'), // error message if failed
});
