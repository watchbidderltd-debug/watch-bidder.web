import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';

// Better Auth user table — camelCase column names match Better Auth's convention
export const userTable = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull().default(''),
  phone: text('phone'),
  postalCode: text('postalCode'),
  postalArea: text('postalArea'),
});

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

export const auctionsTable = pgTable('auctions', {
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

  // Auction config
  duration: text('duration').notNull(), // "1d"|"3d"|"7d"|"14d"|"custom"
  customDays: integer('custom_days').notNull().default(0),
  endsAt: timestamp('ends_at').notNull(),

  // Fulfilment
  fulfilmentShip: boolean('fulfilment_ship').notNull().default(false),
  fulfilmentMeetup: boolean('fulfilment_meetup').notNull().default(false),

  // Photos: array of S3 URLs
  photos: jsonb('photos').notNull().$type<string[]>(),

  // Lifecycle
  status: text('status').notNull().default('active'), // "active"|"ended"|"sold"

  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});
