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
  dealDisputesTable,
  dealsTable,
  messagesTable,
  userTable,
} from '../database/schema';

@Injectable()
export class AdminDealDisputesService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private notifications: NotificationsService,
  ) {}

  async listDisputes(
    page: number,
    limit: number,
    opts: { status?: string; claimedBy?: string } = {},
  ) {
    const offset = (page - 1) * limit;
    const owner = alias(userTable, 'owner_user');
    const buyer = alias(userTable, 'buyer_user');
    const submitter = alias(userTable, 'submitter_user');
    const claimer = alias(userTable, 'claimer_user');

    const filters = [];
    if (opts.status && opts.status !== 'all') {
      filters.push(eq(dealDisputesTable.status, opts.status));
    }
    if (opts.claimedBy === 'unclaimed') {
      filters.push(sql`${dealDisputesTable.claimedBy} IS NULL`);
    } else if (opts.claimedBy && opts.claimedBy !== 'all') {
      filters.push(eq(dealDisputesTable.claimedBy, opts.claimedBy));
    }
    const where = filters.length ? and(...filters) : undefined;

    const [items, [count]] = await Promise.all([
      this.db
        .select({
          id: dealDisputesTable.id,
          status: dealDisputesTable.status,
          issueCategory: dealDisputesTable.issueCategory,
          createdAt: dealDisputesTable.createdAt,
          updatedAt: dealDisputesTable.updatedAt,
          claimedBy: dealDisputesTable.claimedBy,
          claimedByName: claimer.name,
          dealId: dealsTable.id,
          brand: dealsTable.brand,
          model: dealsTable.model,
          agreedPrice: dealsTable.agreedPrice,
          dealStatus: dealsTable.status,
          ownerName: owner.name,
          buyerName: buyer.name,
          submitterName: submitter.name,
        })
        .from(dealDisputesTable)
        .innerJoin(dealsTable, eq(dealsTable.id, dealDisputesTable.dealId))
        .innerJoin(owner, eq(owner.id, dealsTable.ownerId))
        .innerJoin(buyer, eq(buyer.id, dealsTable.buyerId))
        .innerJoin(submitter, eq(submitter.id, dealDisputesTable.submitterId))
        .leftJoin(claimer, eq(claimer.id, dealDisputesTable.claimedBy))
        .where(where)
        .orderBy(desc(dealDisputesTable.createdAt))
        .limit(limit)
        .offset(offset),
      this.db
        .select({ total: sql<number>`count(*)::int` })
        .from(dealDisputesTable)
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

  // Full dispute detail: the deal, both dealers, the submitter, and the entire
  // conversation history so admin can review what was agreed.
  async getDispute(disputeId: string, requestingAdminId: string) {
    const owner = alias(userTable, 'owner_user');
    const buyer = alias(userTable, 'buyer_user');
    const submitter = alias(userTable, 'submitter_user');
    const claimer = alias(userTable, 'claimer_user');

    const [dispute] = await this.db
      .select({
        id: dealDisputesTable.id,
        status: dealDisputesTable.status,
        issueCategory: dealDisputesTable.issueCategory,
        description: dealDisputesTable.description,
        preferredOutcome: dealDisputesTable.preferredOutcome,
        additionalNotes: dealDisputesTable.additionalNotes,
        evidenceUrls: dealDisputesTable.evidenceUrls,
        createdAt: dealDisputesTable.createdAt,
        claimedBy: dealDisputesTable.claimedBy,
        claimedAt: dealDisputesTable.claimedAt,
        claimedByName: claimer.name,
        internalNotes: dealDisputesTable.internalNotes,
        resolvedAt: dealDisputesTable.resolvedAt,
        resolutionNote: dealDisputesTable.resolutionNote,
        resolvedBy: dealDisputesTable.resolvedBy,
        submitterId: dealDisputesTable.submitterId,
        submitterName: submitter.name,
        dealId: dealsTable.id,
        agreedPrice: dealsTable.agreedPrice,
        brand: dealsTable.brand,
        model: dealsTable.model,
        reference: dealsTable.reference,
        dealStatus: dealsTable.status,
        conversationId: dealsTable.conversationId,
        ownerId: dealsTable.ownerId,
        ownerName: owner.name,
        buyerId: dealsTable.buyerId,
        buyerName: buyer.name,
      })
      .from(dealDisputesTable)
      .innerJoin(dealsTable, eq(dealsTable.id, dealDisputesTable.dealId))
      .innerJoin(owner, eq(owner.id, dealsTable.ownerId))
      .innerJoin(buyer, eq(buyer.id, dealsTable.buyerId))
      .innerJoin(submitter, eq(submitter.id, dealDisputesTable.submitterId))
      .leftJoin(claimer, eq(claimer.id, dealDisputesTable.claimedBy))
      .where(eq(dealDisputesTable.id, disputeId))
      .limit(1);

    if (!dispute) throw new NotFoundException('Dispute not found');

    const messages = dispute.conversationId
      ? await this.db
          .select({
            id: messagesTable.id,
            senderId: messagesTable.senderId,
            text: messagesTable.text,
            type: messagesTable.type,
            createdAt: messagesTable.createdAt,
          })
          .from(messagesTable)
          .where(eq(messagesTable.conversationId, dispute.conversationId))
          .orderBy(messagesTable.createdAt)
      : [];

    return {
      ...dispute,
      claimedByMe: dispute.claimedBy === requestingAdminId,
      messages,
    };
  }

  async claimDispute(disputeId: string, adminId: string, force: boolean) {
    const [dispute] = await this.db
      .select({
        status: dealDisputesTable.status,
        claimedBy: dealDisputesTable.claimedBy,
      })
      .from(dealDisputesTable)
      .where(eq(dealDisputesTable.id, disputeId))
      .limit(1);

    if (!dispute) throw new NotFoundException('Dispute not found');
    if (dispute.status === 'resolved') {
      throw new BadRequestException('Dispute is already resolved');
    }
    if (dispute.claimedBy && dispute.claimedBy !== adminId && !force) {
      throw new ConflictException('Dispute is claimed by another admin');
    }

    await this.db
      .update(dealDisputesTable)
      .set({ claimedBy: adminId, claimedAt: new Date(), updatedAt: new Date() })
      .where(eq(dealDisputesTable.id, disputeId));
  }

  async addDisputeNote(disputeId: string, adminId: string, text: string) {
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
      .update(dealDisputesTable)
      .set({
        internalNotes: sql`${dealDisputesTable.internalNotes} || ${JSON.stringify([note])}::jsonb`,
        updatedAt: new Date(),
      })
      .where(eq(dealDisputesTable.id, disputeId));
  }

  // Resolution is purely informational — deals complete off-platform, so there
  // is nothing to settle on the platform. Admin records a note and both parties
  // are notified. No fees, no transaction mechanics.
  async resolveDispute(disputeId: string, adminId: string, note?: string) {
    const [dispute] = await this.db
      .select({
        status: dealDisputesTable.status,
        claimedBy: dealDisputesTable.claimedBy,
        dealId: dealDisputesTable.dealId,
      })
      .from(dealDisputesTable)
      .where(eq(dealDisputesTable.id, disputeId))
      .limit(1);

    if (!dispute) throw new NotFoundException('Dispute not found');
    if (dispute.status === 'resolved') {
      throw new BadRequestException('Dispute is already resolved');
    }
    if (dispute.claimedBy !== adminId) {
      throw new BadRequestException('Claim this dispute before resolving');
    }

    const [admin] = await this.db
      .select({ name: userTable.name })
      .from(userTable)
      .where(eq(userTable.id, adminId))
      .limit(1);

    await this.db
      .update(dealDisputesTable)
      .set({
        status: 'resolved',
        resolvedAt: new Date(),
        resolutionNote: note ?? null,
        resolvedBy: admin?.name ?? 'Admin',
        updatedAt: new Date(),
      })
      .where(eq(dealDisputesTable.id, disputeId));

    const [deal] = await this.db
      .select({
        id: dealsTable.id,
        ownerId: dealsTable.ownerId,
        buyerId: dealsTable.buyerId,
        brand: dealsTable.brand,
        model: dealsTable.model,
      })
      .from(dealsTable)
      .where(eq(dealsTable.id, dispute.dealId))
      .limit(1);

    if (deal) {
      const message = `The dispute on your ${deal.brand} ${deal.model} deal has been resolved by Watch Bidder.`;
      for (const userId of [deal.ownerId, deal.buyerId]) {
        await this.notifications.createAndEmit(
          userId,
          'deal_dispute_resolved',
          message,
          { link: `/dealer/deals/${deal.id}`, dealId: deal.id },
        );
      }
    }
  }
}
