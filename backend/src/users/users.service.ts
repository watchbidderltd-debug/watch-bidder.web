import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, notInArray, or, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  userTable,
  auctionsTable,
  transactionsTable,
  dealerApplicationsTable,
  dealerDocumentsTable,
} from '../database/schema';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { S3Service } from '../s3/s3.service';
import { StripeService } from '../stripe/stripe.service';

@Injectable()
export class UsersService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
    private stripe: StripeService,
  ) {}

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const lat = dto.addressLatitude ? Number(dto.addressLatitude) : null;
    const lng = dto.addressLongitude ? Number(dto.addressLongitude) : null;

    const [updated] = await this.db
      .update(userTable)
      .set({
        name: dto.name,
        phone: dto.phone ?? null,
        postalCode: dto.postalCode ?? null,
        postalArea: dto.postalArea ?? null,
        addressFormatted: dto.addressFormatted ?? null,
        addressPlaceId: dto.addressPlaceId ?? null,
        addressLatitude: Number.isFinite(lat as number) ? String(lat) : null,
        addressLongitude: Number.isFinite(lng as number) ? String(lng) : null,
      })
      .where(eq(userTable.id, userId))
      .returning();

    return updated;
  }

  // Irreversible GDPR-style deletion: anonymises the user (soft-delete) while
  // preserving the records the counterparty depends on (auctions, bids,
  // transactions, messages, disputes). The deleted user surfaces as
  // "Deleted user" in those records.
  async deleteAccount(userId: string): Promise<void> {
    // 1. Preconditions — block deletion mid-deal. Nothing is changed if blocked.
    const reasons: string[] = [];

    const [activeTransaction] = await this.db
      .select({ id: transactionsTable.id })
      .from(transactionsTable)
      .where(
        and(
          or(
            eq(transactionsTable.sellerId, userId),
            eq(transactionsTable.dealerId, userId),
          ),
          notInArray(transactionsTable.status, ['complete', 'cancelled']),
        ),
      )
      .limit(1);
    if (activeTransaction) {
      reasons.push('active_transaction');
    }

    const [activeAuction] = await this.db
      .select({ id: auctionsTable.id })
      .from(auctionsTable)
      .where(
        and(
          eq(auctionsTable.sellerId, userId),
          inArray(auctionsTable.status, ['active', 'frozen']),
        ),
      )
      .limit(1);
    if (activeAuction) {
      reasons.push('active_auction');
    }

    if (reasons.length > 0) {
      throw new ConflictException({
        code: 'ACCOUNT_DELETE_BLOCKED',
        reasons,
        message:
          'Resolve your active transactions and auctions before deleting your account.',
      });
    }

    // 2. Cancel an active dealer subscription so billing stops. A failure here
    //    throws and aborts before any data is changed — no deletion with live
    //    billing. Retry-safe: cancelling again no-ops once the sub is gone.
    const [user] = await this.db
      .select({ subscriptionStatus: userTable.subscriptionStatus })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    if (
      user?.subscriptionStatus === 'active' ||
      user?.subscriptionStatus === 'past_due'
    ) {
      await this.stripe.cancelSubscription(userId);
    }

    // 3. Delete dealer verification documents (PII) from the private S3 bucket.
    //    Done before the DB tx so a failed tx can be retried safely (key
    //    deletion is idempotent). The DB rows are removed in step 4 via cascade.
    const documents = await this.db
      .select({ storageKey: dealerDocumentsTable.storageKey })
      .from(dealerDocumentsTable)
      .innerJoin(
        dealerApplicationsTable,
        eq(
          dealerDocumentsTable.dealerApplicationId,
          dealerApplicationsTable.id,
        ),
      )
      .where(eq(dealerApplicationsTable.userId, userId));

    for (const doc of documents) {
      await this.s3.deletePrivateObject(doc.storageKey);
    }

    // 4. Anonymise the user and sever sign-in, atomically. The user row is kept
    //    so dependent records (transactions, bids, etc.) stay intact; only
    //    identifying details are scrubbed. The real email is released so it can
    //    be used to register a fresh account. Deleting the account rows removes
    //    the password credential; deleting sessions forces logout. Deleting the
    //    dealer applications cascades to dealer_documents rows.
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`
        UPDATE "user" SET
          name = 'Deleted user',
          email = ${`deleted-${userId}@deleted.invalid`},
          phone = NULL,
          "postalCode" = NULL,
          "postalArea" = NULL,
          address_formatted = NULL,
          address_place_id = NULL,
          address_latitude = NULL,
          address_longitude = NULL,
          image = NULL,
          stripe_customer_id = NULL,
          stripe_payment_method_id = NULL,
          stripe_card_last4 = NULL,
          stripe_card_brand = NULL,
          subscription_status = NULL,
          stripe_subscription_id = NULL,
          deleted_at = NOW()
        WHERE id = ${userId}
      `);
      await tx.execute(sql`DELETE FROM "account" WHERE "userId" = ${userId}`);
      await tx.execute(sql`DELETE FROM "session" WHERE "userId" = ${userId}`);
      await tx.execute(
        sql`DELETE FROM dealer_applications WHERE user_id = ${userId}`,
      );
    });
  }
}
