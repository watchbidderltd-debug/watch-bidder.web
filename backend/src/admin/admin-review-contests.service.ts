import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { NotificationsService } from '../notifications/notifications.service';
import {
  dealsTable,
  reviewContestsTable,
  reviewsTable,
  userTable,
} from '../database/schema';

// Court-of-appeal over the reputation system. Admin sits outside the automatic
// loop — reviews and backout flags count the moment they are left; this queue
// only rules on the ones a dealer contests. Uphold leaves everything in place;
// remove sets reviews.removedAt, which every score (reliability, star rating,
// profile list) already honours, and reverses the denormalised backoutCount.
@Injectable()
export class AdminReviewContestsService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private notifications: NotificationsService,
  ) {}

  async listContests(
    page: number,
    limit: number,
    opts: { status?: string; claimedBy?: string } = {},
  ) {
    const offset = (page - 1) * limit;
    const reviewer = alias(userTable, 'reviewer_user');
    const subject = alias(userTable, 'subject_user');
    const claimer = alias(userTable, 'claimer_user');

    const filters = [];
    if (opts.status && opts.status !== 'all') {
      filters.push(eq(reviewContestsTable.status, opts.status));
    }
    if (opts.claimedBy === 'unclaimed') {
      filters.push(sql`${reviewContestsTable.claimedBy} IS NULL`);
    } else if (opts.claimedBy && opts.claimedBy !== 'all') {
      filters.push(eq(reviewContestsTable.claimedBy, opts.claimedBy));
    }
    const where = filters.length ? and(...filters) : undefined;

    const [items, [count]] = await Promise.all([
      this.db
        .select({
          id: reviewContestsTable.id,
          status: reviewContestsTable.status,
          outcome: reviewContestsTable.outcome,
          createdAt: reviewContestsTable.createdAt,
          updatedAt: reviewContestsTable.updatedAt,
          claimedBy: reviewContestsTable.claimedBy,
          claimedByName: claimer.name,
          reviewId: reviewsTable.id,
          rating: reviewsTable.rating,
          reviewOutcome: reviewsTable.outcome,
          brand: dealsTable.brand,
          model: dealsTable.model,
          reviewerName: reviewer.name,
          subjectName: subject.name,
        })
        .from(reviewContestsTable)
        .innerJoin(
          reviewsTable,
          eq(reviewsTable.id, reviewContestsTable.reviewId),
        )
        .innerJoin(dealsTable, eq(dealsTable.id, reviewsTable.dealId))
        .innerJoin(reviewer, eq(reviewer.id, reviewsTable.reviewerId))
        .innerJoin(subject, eq(subject.id, reviewsTable.subjectId))
        .leftJoin(claimer, eq(claimer.id, reviewContestsTable.claimedBy))
        .where(where)
        .orderBy(desc(reviewContestsTable.createdAt))
        .limit(limit)
        .offset(offset),
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(reviewContestsTable)
        .where(where),
    ]);

    return {
      items,
      total: count?.total ?? 0,
      page,
      limit,
      hasActiveFilters:
        (!!opts.status && opts.status !== 'all') ||
        (!!opts.claimedBy && opts.claimedBy !== 'all'),
    };
  }

  // Full contest detail: the review, both dealers, the deal context and the
  // submitter's reason — everything the acceptance criteria say an admin needs
  // to decide.
  async getContest(contestId: string, requestingAdminId: string) {
    const reviewer = alias(userTable, 'reviewer_user');
    const subject = alias(userTable, 'subject_user');
    const claimer = alias(userTable, 'claimer_user');

    const [contest] = await this.db
      .select({
        id: reviewContestsTable.id,
        status: reviewContestsTable.status,
        outcome: reviewContestsTable.outcome,
        reason: reviewContestsTable.reason,
        createdAt: reviewContestsTable.createdAt,
        claimedBy: reviewContestsTable.claimedBy,
        claimedAt: reviewContestsTable.claimedAt,
        claimedByName: claimer.name,
        internalNotes: reviewContestsTable.internalNotes,
        resolvedAt: reviewContestsTable.resolvedAt,
        resolutionNote: reviewContestsTable.resolutionNote,
        resolvedBy: reviewContestsTable.resolvedBy,
        reviewId: reviewsTable.id,
        rating: reviewsTable.rating,
        comment: reviewsTable.comment,
        reviewOutcome: reviewsTable.outcome,
        reviewCreatedAt: reviewsTable.createdAt,
        reply: reviewsTable.reply,
        removedAt: reviewsTable.removedAt,
        dealId: dealsTable.id,
        brand: dealsTable.brand,
        model: dealsTable.model,
        reference: dealsTable.reference,
        agreedPrice: dealsTable.agreedPrice,
        dealStatus: dealsTable.status,
        reviewerId: reviewsTable.reviewerId,
        reviewerName: reviewer.name,
        subjectId: reviewsTable.subjectId,
        subjectName: subject.name,
      })
      .from(reviewContestsTable)
      .innerJoin(
        reviewsTable,
        eq(reviewsTable.id, reviewContestsTable.reviewId),
      )
      .innerJoin(dealsTable, eq(dealsTable.id, reviewsTable.dealId))
      .innerJoin(reviewer, eq(reviewer.id, reviewsTable.reviewerId))
      .innerJoin(subject, eq(subject.id, reviewsTable.subjectId))
      .leftJoin(claimer, eq(claimer.id, reviewContestsTable.claimedBy))
      .where(eq(reviewContestsTable.id, contestId))
      .limit(1);

    if (!contest) throw new NotFoundException('Contest not found');

    return {
      ...contest,
      claimedByMe: contest.claimedBy === requestingAdminId,
    };
  }

  async claimContest(contestId: string, adminId: string, force: boolean) {
    const [contest] = await this.db
      .select({
        status: reviewContestsTable.status,
        claimedBy: reviewContestsTable.claimedBy,
      })
      .from(reviewContestsTable)
      .where(eq(reviewContestsTable.id, contestId))
      .limit(1);

    if (!contest) throw new NotFoundException('Contest not found');
    if (contest.status === 'resolved') {
      throw new BadRequestException('Contest is already resolved');
    }
    if (contest.claimedBy && contest.claimedBy !== adminId && !force) {
      throw new ConflictException('Contest is claimed by another admin');
    }

    await this.db
      .update(reviewContestsTable)
      .set({ claimedBy: adminId, claimedAt: new Date(), updatedAt: new Date() })
      .where(eq(reviewContestsTable.id, contestId));
  }

  async addContestNote(contestId: string, adminId: string, text: string) {
    const [admin] = await this.db
      .select({ name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, adminId))
      .limit(1);

    const note = {
      text,
      adminId,
      adminName: admin?.name ?? 'Admin',
      createdAt: new Date().toISOString(),
    };

    await this.db
      .update(reviewContestsTable)
      .set({
        internalNotes: sql`${reviewContestsTable.internalNotes} || ${JSON.stringify([note])}::jsonb`,
        updatedAt: new Date(),
      })
      .where(eq(reviewContestsTable.id, contestId));
  }

  // The ruling. 'upheld' leaves the review and its effects in place; 'removed'
  // hides it and reverses its effect on every score: removedAt is what the
  // reliability score, star rating and profile list all key off, and the
  // denormalised backoutCount is decremented in the same transaction when the
  // removed review was a backout flag. Both dealers are notified either way.
  async resolveContest(
    contestId: string,
    adminId: string,
    outcome: 'upheld' | 'removed',
    note?: string,
  ) {
    const [contest] = await this.db
      .select({
        status: reviewContestsTable.status,
        claimedBy: reviewContestsTable.claimedBy,
        reviewId: reviewContestsTable.reviewId,
      })
      .from(reviewContestsTable)
      .where(eq(reviewContestsTable.id, contestId))
      .limit(1);

    if (!contest) throw new NotFoundException('Contest not found');
    if (contest.status === 'resolved') {
      throw new BadRequestException('Contest is already resolved');
    }
    if (contest.claimedBy !== adminId) {
      throw new BadRequestException('Claim this contest before resolving');
    }

    const [admin] = await this.db
      .select({ name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, adminId))
      .limit(1);

    const [review] = await this.db
      .select({
        id: reviewsTable.id,
        reviewerId: reviewsTable.reviewerId,
        subjectId: reviewsTable.subjectId,
        outcome: reviewsTable.outcome,
        removedAt: reviewsTable.removedAt,
        dealId: reviewsTable.dealId,
      })
      .from(reviewsTable)
      .where(eq(reviewsTable.id, contest.reviewId))
      .limit(1);

    if (!review) throw new NotFoundException('Review not found');

    await this.db.transaction(async (tx) => {
      await tx
        .update(reviewContestsTable)
        .set({
          status: 'resolved',
          outcome,
          resolvedAt: new Date(),
          resolutionNote: note ?? null,
          resolvedBy: admin?.name ?? 'Admin',
          updatedAt: new Date(),
        })
        .where(eq(reviewContestsTable.id, contestId));

      if (outcome === 'removed' && !review.removedAt) {
        await tx
          .update(reviewsTable)
          .set({ removedAt: new Date() })
          .where(eq(reviewsTable.id, review.id));

        if (review.outcome === 'backed_out') {
          await tx
            .update(userTable)
            .set({
              backoutCount: sql`GREATEST(${userTable.backoutCount} - 1, 0)`,
            })
            .where(eq(userTable.id, review.subjectId));
        }
      }
    });

    const [deal] = await this.db
      .select({ brand: dealsTable.brand, model: dealsTable.model })
      .from(dealsTable)
      .where(eq(dealsTable.id, review.dealId))
      .limit(1);

    const dealLabel = deal ? `${deal.brand} ${deal.model}` : 'watch';
    const messages: Record<string, string> = {
      [review.subjectId]:
        outcome === 'removed'
          ? `Your report was upheld — the contested review on the ${dealLabel} deal was removed.`
          : `Your report was reviewed — the contested review on the ${dealLabel} deal stays.`,
      [review.reviewerId]:
        outcome === 'removed'
          ? `Your review on the ${dealLabel} deal was removed after a report.`
          : `Your review on the ${dealLabel} deal was checked and stays up.`,
    };

    for (const [userId, message] of Object.entries(messages)) {
      await this.notifications.createAndEmit(
        userId,
        'review_contest_resolved',
        message,
        { link: `/dealer/deals/${review.dealId}`, reviewId: review.id },
      );
    }
  }
}
