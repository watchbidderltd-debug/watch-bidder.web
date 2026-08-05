import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  and,
  desc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import sharp from 'sharp';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  userTable,
  auctionsTable,
  transactionsTable,
  dealerApplicationsTable,
  dealerDocumentsTable,
  dealerInventoryTable,
  dealsTable,
  reviewContestsTable,
  reviewsTable,
} from '../database/schema';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { canViewDealerProfile } from './dealer-profile.access';
import { computeReliability, type Reliability } from './reliability';
import { S3Service } from '../s3/s3.service';
import { StripeService } from '../stripe/stripe.service';
import { VouchesService } from '../vouches/vouches.service';

// How many reviews the listing-page section renders inline. The rest are one
// click away on the profile, which lists every one. Five because the rows are
// tall (avatar, outcome tag, comment, optional dealer reply) and a wall of them
// at the foot of a listing is not social proof, it is a second page.
const RECENT_REVIEWS_LIMIT = 5;

@Injectable()
export class UsersService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
    private stripe: StripeService,
    private vouches: VouchesService,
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
        socialLinks: (dto.socialLinks as Record<string, string>) ?? null,
      })
      .where(eq(userTable.id, userId))
      .returning();

    return updated;
  }

  // Set the user's profile picture: compress to a square, upload to the public
  // bucket under avatars/{userId}/, delete the previous one, and persist the URL.
  // Returns the new URL so the frontend can sync the Better Auth session.
  async setAvatar(userId: string, file: Express.Multer.File): Promise<string> {
    const buffer = await sharp(file.buffer)
      .rotate()
      .resize(400, 400, { fit: 'cover' })
      .webp({ quality: 82 })
      .toBuffer();

    const url = await this.s3.upload(
      {
        ...file,
        buffer,
        mimetype: 'image/webp',
        size: buffer.length,
        originalname: 'avatar.webp',
      },
      `avatars/${userId}`,
    );

    const [prev] = await this.db
      .select({ image: userTable.image })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    await this.db
      .update(userTable)
      .set({ image: url })
      .where(eq(userTable.id, userId));

    if (prev?.image) {
      await this.s3.deleteObjects([prev.image]);
    }

    return url;
  }

  // Remove the user's profile picture: clear the column and delete the object.
  async removeAvatar(userId: string): Promise<void> {
    const [prev] = await this.db
      .select({ image: userTable.image })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    await this.db
      .update(userTable)
      .set({ image: null })
      .where(eq(userTable.id, userId));

    if (prev?.image) {
      await this.s3.deleteObjects([prev.image]);
    }
  }

  // Every approved, active dealer with a plottable location, for the Dealer
  // Directory map. Mirrors the approved-dealer join used across the cross-dealer
  // surfaces (inventory.service browse/storefront). Excludes pending/rejected
  // applications, suspended and deleted accounts, and dealers without
  // coordinates. The viewer's own row IS included, flagged `isSelf`, so the map
  // can render a distinct "you are here" pin.
  async listDealerDirectory(viewerId: string) {
    const rows = await this.db
      .select({
        dealerId: userTable.id,
        dealerName: userTable.name,
        businessName: dealerApplicationsTable.businessName,
        location: userTable.addressFormatted,
        latitude: userTable.addressLatitude,
        longitude: userTable.addressLongitude,
      })
      .from(userTable)
      .innerJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(
        and(
          isNull(userTable.suspendedAt),
          isNull(userTable.deletedAt),
          isNotNull(userTable.addressLatitude),
          isNotNull(userTable.addressLongitude),
        ),
      );

    return rows.map((r) => ({
      dealerId: r.dealerId,
      dealerName: r.businessName || r.dealerName,
      // Label from the user's registered address — the same Google Places pick
      // the coordinates come from — so the label matches the pin. (The
      // application's business_city is a stale/placeholder copy for legacy rows.)
      dealerLocation: r.location ?? null,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      isSelf: r.dealerId === viewerId,
    }));
  }

  // Free-text dealer lookup for the dashboard global search. Matches approved,
  // active dealers by account name or business name; excludes the viewer's own
  // account. Unlike the directory this ignores coordinates so name matches
  // surface even for dealers who haven't set a location yet.
  async searchDealers(viewerId: string, q: string) {
    const term = `%${q}%`;
    const rows = await this.db
      .select({
        dealerId: userTable.id,
        dealerName: userTable.name,
        businessName: dealerApplicationsTable.businessName,
        location: userTable.addressFormatted,
      })
      .from(userTable)
      .innerJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(
        and(
          ne(userTable.id, viewerId),
          isNull(userTable.suspendedAt),
          isNull(userTable.deletedAt),
          or(
            ilike(userTable.name, term),
            ilike(dealerApplicationsTable.businessName, term),
          ),
        ),
      )
      .limit(8);

    const reliability = await this.reliabilityFor(rows.map((r) => r.dealerId));
    return rows.map((r) => ({
      dealerId: r.dealerId,
      dealerName: r.businessName || r.dealerName,
      dealerLocation: r.location ?? null,
      reliability: reliability.get(r.dealerId) ?? computeReliability(0, 0),
    }));
  }

  // Reliability score per subject, computed live from received reviews: completed
  // vs counterparty-backout outcomes. 'no_fault' rows and overturned backouts
  // (removedAt set) are excluded here, so computeReliability only weighs genuine
  // backouts. Returns a map keyed by subjectId; ids with no reviews are absent
  // (callers default them to a zero-count, below-threshold score).
  private async reliabilityFor(
    subjectIds: string[],
  ): Promise<Map<string, Reliability>> {
    if (subjectIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        subjectId: reviewsTable.subjectId,
        completed: sql<number>`count(*) filter (where ${reviewsTable.outcome} = 'completed' and ${reviewsTable.removedAt} is null)::int`,
        backouts: sql<number>`count(*) filter (where ${reviewsTable.outcome} = 'backed_out' and ${reviewsTable.removedAt} is null)::int`,
      })
      .from(reviewsTable)
      .where(inArray(reviewsTable.subjectId, subjectIds))
      .groupBy(reviewsTable.subjectId);

    const map = new Map<string, Reliability>();
    for (const r of rows) {
      map.set(r.subjectId, computeReliability(r.completed, r.backouts));
    }
    return map;
  }

  // Star rating average and review count for one dealer. Removed reviews
  // (removedAt set) are excluded, so an overturned backout flag or a moderated
  // review neither counts toward the rating nor shows in the list. Shared by the
  // full profile and the listing-page reputation strip: two copies of this query
  // would let the popup and the listing disagree about the same dealer's rating.
  private async starRatingFor(
    dealerId: string,
  ): Promise<{ average: number | null; count: number }> {
    const [row] = await this.db
      .select({
        average: sql<string | null>`avg(${reviewsTable.rating})`,
        count: sql<number>`count(*)::int`,
      })
      .from(reviewsTable)
      .where(
        and(
          eq(reviewsTable.subjectId, dealerId),
          isNull(reviewsTable.removedAt),
        ),
      );

    return {
      average: row?.average != null ? Number(row.average) : null,
      count: row?.count ?? 0,
    };
  }

  // The dealer's written reviews, newest first. Removed reviews (removedAt set)
  // never appear, so a moderated review is gone from every presentation at once.
  //
  // `contestStatus` drives the "under review" tag while an appeal is open and
  // tells the owner's UI a review can no longer be contested. Upheld contests
  // surface as null — an upheld review looks like any other; only an open
  // dispute is flagged. Removed reviews never reach this list at all.
  //
  // Shared by the full profile (no limit) and the listing-page section
  // (RECENT_REVIEWS_LIMIT), same reason as starRatingFor: two copies of this
  // query would let the listing and the profile disagree about which reviews a
  // dealer has, or render the same review two different ways.
  private reviewsFor(dealerId: string, limit?: number) {
    const reviewer = alias(userTable, 'review_author');
    const query = this.db
      .select({
        id: reviewsTable.id,
        rating: reviewsTable.rating,
        comment: reviewsTable.comment,
        outcome: reviewsTable.outcome,
        createdAt: reviewsTable.createdAt,
        reviewerId: reviewer.id,
        reviewerName: reviewer.name,
        reviewerImage: reviewer.image,
        reply: reviewsTable.reply,
        repliedAt: reviewsTable.repliedAt,
        contestStatus: sql<
          string | null
        >`CASE WHEN ${reviewContestsTable.status} = 'open' THEN 'open' WHEN ${reviewContestsTable.id} IS NOT NULL THEN 'resolved' ELSE NULL END`,
      })
      .from(reviewsTable)
      .innerJoin(reviewer, eq(reviewer.id, reviewsTable.reviewerId))
      .leftJoin(
        reviewContestsTable,
        eq(reviewContestsTable.reviewId, reviewsTable.id),
      )
      .where(
        and(
          eq(reviewsTable.subjectId, dealerId),
          isNull(reviewsTable.removedAt),
        ),
      )
      .orderBy(desc(reviewsTable.createdAt));

    return limit === undefined ? query : query.limit(limit);
  }

  // Target lookup plus the access gate, shared by both public dealer reads.
  // Kept in one place because this is what preserves blind bidding: dealers may
  // view any dealer, but a seller may only view a dealer they have an initiated
  // transaction with (i.e. after accepting that dealer's bid), and the dealer
  // must be approved and active — pending/rejected/suspended/deleted dealers 404
  // rather than leak that they exist.
  private async loadViewableDealer(viewerId: string, targetId: string) {
    const [target] = await this.db
      .select({
        dealerId: userTable.id,
        dealerName: userTable.name,
        dealerImage: userTable.image,
        businessName: dealerApplicationsTable.businessName,
        location: userTable.addressFormatted,
        socialLinks: userTable.socialLinks,
      })
      .from(userTable)
      .innerJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(
        and(
          eq(userTable.id, targetId),
          isNull(userTable.suspendedAt),
          isNull(userTable.deletedAt),
        ),
      )
      .limit(1);

    if (!target) throw new NotFoundException('Dealer not found');

    // Only sellers are gated; dealers (and admins) see any profile. The `role`
    // column is Better-Auth-managed and not declared in schema.ts, so read it raw.
    // The transaction lookup is skipped when the role alone grants access.
    // Returned to the caller so the vouch info can gate the "Vouch" action on it.
    let viewerRole: string | null = null;
    if (viewerId !== targetId) {
      const roleResult = await this.db.execute(
        sql`SELECT role FROM "user" WHERE id = ${viewerId} LIMIT 1`,
      );
      const role = (roleResult.rows[0] as { role: string | null } | undefined)
        ?.role;
      viewerRole = role ?? null;

      let hasTransaction = false;
      if (role !== 'dealer' && role !== 'admin') {
        const [transaction] = await this.db
          .select({ id: transactionsTable.id })
          .from(transactionsTable)
          .where(
            and(
              eq(transactionsTable.sellerId, viewerId),
              eq(transactionsTable.dealerId, targetId),
            ),
          )
          .limit(1);
        hasTransaction = !!transaction;
      }

      if (
        !canViewDealerProfile({
          viewerId,
          targetId,
          viewerRole: role ?? null,
          hasTransaction,
        })
      ) {
        throw new ForbiddenException(
          'You can view this dealer once you have a transaction with them',
        );
      }
    }

    return { target, viewerRole };
  }

  // How many watches this dealer currently has on the marketplace — the exact
  // set GET /dealer/inventory/dealer/:id returns, so the count beside the
  // "See other items" link and the grid it opens can never disagree. Covered by
  // dealer_inventory_dealer_status_idx, so both dealer reads can afford it
  // inline rather than making the listing page pay for a second request.
  private async availableStockCount(dealerId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealerInventoryTable)
      .where(
        and(
          eq(dealerInventoryTable.dealerId, dealerId),
          eq(dealerInventoryTable.status, 'available'),
        ),
      );
    return row?.count ?? 0;
  }

  // The trust signals on their own — star rating, reliability and the
  // Established flag — for the dealer identity block on a listing page.
  // Deliberately not getPublicDealerProfile: that also loads every written
  // review, the deal volume, tenure and the viewer's own vouch state, none of
  // which the listing shows. Same gate, so a seller still cannot read a dealer
  // they have no transaction with.
  async getDealerReputation(viewerId: string, targetId: string) {
    const { target } = await this.loadViewableDealer(viewerId, targetId);

    // standingFor, not profileVouchInfo: the latter also resolves the "vouched
    // by" list and whether this viewer may vouch — fields a listing never shows.
    const [reliability, starRating, standing, stockCount] = await Promise.all([
      this.reliabilityFor([target.dealerId]),
      this.starRatingFor(target.dealerId),
      this.vouches.standingFor([target.dealerId]),
      this.availableStockCount(target.dealerId),
    ]);

    // Zero-defaults rather than absent keys, same as searchDealers: a dealer with
    // no history is "new", not missing, so the UI renders its placeholder rather
    // than a misleading zero.
    return {
      dealerImage: target.dealerImage ?? null,
      reliability: reliability.get(target.dealerId) ?? computeReliability(0, 0),
      starRating,
      established: standing.get(target.dealerId)?.established ?? false,
      stockCount,
    };
  }

  // Star rating, reliability and the most recent reviews — the reviews section
  // at the foot of a dealer-owned listing. Neither existing read fits:
  // /reputation is deliberately three numbers and is shared with the identity
  // block that shows only those numbers, and getPublicDealerProfile also loads
  // every review, deal volume, tenure and vouch state.
  //
  // The summary and the rows come from one response on purpose: a section that
  // says "4.8 (12)" above a list drawn from a second request could show a rating
  // that does not match the reviews under it. Same gate as both, so nothing new
  // is exposed — a seller still cannot read a dealer they have no transaction
  // with, and a suspended dealer still 404s.
  async getDealerRecentReviews(viewerId: string, targetId: string) {
    const { target } = await this.loadViewableDealer(viewerId, targetId);

    const [reliability, starRating, reviews] = await Promise.all([
      this.reliabilityFor([target.dealerId]),
      this.starRatingFor(target.dealerId),
      this.reviewsFor(target.dealerId, RECENT_REVIEWS_LIMIT),
    ]);

    // Zero-defaults rather than absent keys, same as getDealerReputation: a
    // dealer with no history is "new", not missing. starRating.count is the
    // dealer's whole non-removed total, not the number of rows returned — it is
    // what the "See all N reviews" link counts.
    return {
      reliability: reliability.get(target.dealerId) ?? computeReliability(0, 0),
      starRating,
      reviews,
    };
  }

  // Public "business card" for a dealer: reputation, every written review, deal
  // volume, tenure and the viewer's own vouch state.
  async getPublicDealerProfile(viewerId: string, targetId: string) {
    const { target, viewerRole } = await this.loadViewableDealer(
      viewerId,
      targetId,
    );

    // Removed reviews (removedAt set) are excluded from the rating, the review
    // list and the reliability score alike, so an overturned backout flag or a
    // moderated review neither counts nor shows.
    const reliability = await this.reliabilityFor([target.dealerId]);
    const starRating = await this.starRatingFor(target.dealerId);

    // No limit here: the profile is the full history the listing-page section
    // links out to.
    const reviews = await this.reviewsFor(target.dealerId);

    const [volumeRow] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealsTable)
      .where(
        and(
          eq(dealsTable.status, 'completed'),
          or(
            eq(dealsTable.ownerId, target.dealerId),
            eq(dealsTable.buyerId, target.dealerId),
          ),
        ),
      );

    const stockCount = await this.availableStockCount(target.dealerId);

    // user.createdAt is Better-Auth-managed and not in schema.ts — read raw.
    const memberSinceRes = await this.db.execute(
      sql`SELECT "createdAt" FROM "user" WHERE id = ${target.dealerId} LIMIT 1`,
    );
    const memberSince =
      (memberSinceRes.rows[0] as { createdAt: string | Date } | undefined)
        ?.createdAt ?? null;

    // Peer vouching: the Established badge, the "vouched by" list, the dealer's
    // own vouch track record, and whether this viewer may vouch/revoke.
    const vouchInfo = await this.vouches.profileVouchInfo(
      viewerId,
      viewerRole,
      target.dealerId,
    );

    return {
      dealerId: target.dealerId,
      dealerName: target.businessName || target.dealerName,
      dealerImage: target.dealerImage ?? null,
      location: target.location ?? null,
      socialLinks: target.socialLinks ?? {},
      reliability: reliability.get(target.dealerId) ?? computeReliability(0, 0),
      starRating,
      reviews,
      dealVolume: volumeRow?.count ?? 0,
      stockCount,
      memberSince,
      ...vouchInfo,
    };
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
