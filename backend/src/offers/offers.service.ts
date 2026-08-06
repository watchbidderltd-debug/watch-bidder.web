import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { MessagesService } from '../messages/messages.service';
import { MessagesGateway } from '../messages/messages.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { S3Service } from '../s3/s3.service';
import {
  dealDisputesTable,
  dealerInventoryTable,
  dealsTable,
  inventoryOffersTable,
  reviewContestsTable,
  reviewPromptDismissalsTable,
  reviewsTable,
  userTable,
} from '../database/schema';
import { VouchesService } from '../vouches/vouches.service';
import {
  buyNowBlockReason,
  ITEM_UNAVAILABLE,
  PRICE_CHANGED,
} from './buy-now-eligibility';
import { offerBlockReason } from './offer-eligibility';
import { siblingsToNotify } from './sibling-close';
import { BuyAtAskingPriceDto } from './dto/buy-at-asking-price.dto';
import { ContestReviewDto } from './dto/contest-review.dto';
import { CreateOfferDto } from './dto/create-offer.dto';
import { CreateReviewDto } from './dto/create-review.dto';
import { RaiseDealDisputeDto } from './dto/raise-deal-dispute.dto';
import { ReplyReviewDto } from './dto/reply-review.dto';
import { reviewSubject } from './review-eligibility';

@Injectable()
export class OffersService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private messages: MessagesService,
    private gateway: MessagesGateway,
    private notifications: NotificationsService,
    private s3: S3Service,
    private settings: PlatformSettingsService,
    private vouches: VouchesService,
  ) {}

  // ─── Offers ────────────────────────────────────────────────────────────────

  // A dealer makes a direct offer on another dealer's available item. One
  // pending offer per (sender, item) — re-offering requires withdrawing first.
  async makeOffer(itemId: string, senderId: string, dto: CreateOfferDto) {
    const [item] = await this.db
      .select({
        dealerId: dealerInventoryTable.dealerId,
        status: dealerInventoryTable.status,
        brand: dealerInventoryTable.brand,
        model: dealerInventoryTable.model,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, itemId))
      .limit(1);

    if (!item) throw new NotFoundException('Inventory item not found');

    const blocked = offerBlockReason({
      senderId,
      ownerId: item.dealerId,
      status: item.status,
    });
    if (blocked === 'own_item') {
      throw new ForbiddenException('Cannot make an offer on your own item');
    }
    if (blocked === 'unavailable') {
      throw new BadRequestException('Item is not available');
    }

    const [existing] = await this.db
      .select({ id: inventoryOffersTable.id })
      .from(inventoryOffersTable)
      .where(
        and(
          eq(inventoryOffersTable.itemId, itemId),
          eq(inventoryOffersTable.senderId, senderId),
          eq(inventoryOffersTable.status, 'pending'),
        ),
      )
      .limit(1);

    if (existing) {
      throw new BadRequestException(
        'You already have a pending offer on this item',
      );
    }

    const [offer] = await this.db
      .insert(inventoryOffersTable)
      .values({
        itemId,
        ownerId: item.dealerId,
        senderId,
        amount: dto.amount,
        message: dto.message?.trim() || null,
      })
      .returning({ id: inventoryOffersTable.id });

    await this.notifications.createAndEmit(
      item.dealerId,
      'offer_received',
      `You received a £${dto.amount.toLocaleString()} offer on your ${item.brand} ${item.model}.`,
      { link: '/dealer/offers?tab=received', offerId: offer.id },
    );

    return { id: offer.id };
  }

  // Offers the viewer has sent, newest first.
  async findSent(userId: string) {
    const owner = alias(userTable, 'owner_user');
    return this.db
      .select({
        id: inventoryOffersTable.id,
        itemId: inventoryOffersTable.itemId,
        amount: inventoryOffersTable.amount,
        message: inventoryOffersTable.message,
        status: inventoryOffersTable.status,
        createdAt: inventoryOffersTable.createdAt,
        brand: dealerInventoryTable.brand,
        model: dealerInventoryTable.model,
        photos: dealerInventoryTable.photos,
        ownerId: inventoryOffersTable.ownerId,
        ownerName: owner.name,
      })
      .from(inventoryOffersTable)
      .innerJoin(
        dealerInventoryTable,
        eq(dealerInventoryTable.id, inventoryOffersTable.itemId),
      )
      .innerJoin(owner, eq(owner.id, inventoryOffersTable.ownerId))
      .where(eq(inventoryOffersTable.senderId, userId))
      .orderBy(desc(inventoryOffersTable.createdAt));
  }

  // Offers received on the viewer's items, newest first.
  async findReceived(userId: string) {
    const sender = alias(userTable, 'sender_user');
    return this.db
      .select({
        id: inventoryOffersTable.id,
        itemId: inventoryOffersTable.itemId,
        amount: inventoryOffersTable.amount,
        message: inventoryOffersTable.message,
        status: inventoryOffersTable.status,
        createdAt: inventoryOffersTable.createdAt,
        brand: dealerInventoryTable.brand,
        model: dealerInventoryTable.model,
        photos: dealerInventoryTable.photos,
        itemStatus: dealerInventoryTable.status,
        senderId: inventoryOffersTable.senderId,
        senderName: sender.name,
      })
      .from(inventoryOffersTable)
      .innerJoin(
        dealerInventoryTable,
        eq(dealerInventoryTable.id, inventoryOffersTable.itemId),
      )
      .innerJoin(sender, eq(sender.id, inventoryOffersTable.senderId))
      .where(eq(inventoryOffersTable.ownerId, userId))
      .orderBy(desc(inventoryOffersTable.createdAt));
  }

  // Sender withdraws their own still-pending offer.
  async withdrawOffer(offerId: string, userId: string) {
    const result = await this.db
      .update(inventoryOffersTable)
      .set({ status: 'withdrawn', updatedAt: new Date() })
      .where(
        and(
          eq(inventoryOffersTable.id, offerId),
          eq(inventoryOffersTable.senderId, userId),
          eq(inventoryOffersTable.status, 'pending'),
        ),
      )
      .returning({ id: inventoryOffersTable.id });

    if (result.length === 0) {
      throw new BadRequestException('Offer cannot be withdrawn');
    }
    return { ok: true };
  }

  // Owner declines a pending offer.
  async declineOffer(offerId: string, userId: string) {
    const result = await this.db
      .update(inventoryOffersTable)
      .set({ status: 'declined', updatedAt: new Date() })
      .where(
        and(
          eq(inventoryOffersTable.id, offerId),
          eq(inventoryOffersTable.ownerId, userId),
          eq(inventoryOffersTable.status, 'pending'),
        ),
      )
      .returning({
        id: inventoryOffersTable.id,
        senderId: inventoryOffersTable.senderId,
        itemId: inventoryOffersTable.itemId,
      });

    if (result.length === 0) {
      throw new BadRequestException('Offer cannot be declined');
    }

    const [offer] = result;
    const [item] = await this.db
      .select({
        brand: dealerInventoryTable.brand,
        model: dealerInventoryTable.model,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, offer.itemId))
      .limit(1);

    await this.notifications.createAndEmit(
      offer.senderId,
      'offer_declined',
      `Your offer on the ${item?.brand ?? ''} ${item?.model ?? ''} was declined.`,
      { link: '/dealer/offers?tab=sent', offerId: offer.id },
    );

    return { ok: true };
  }

  // Owner accepts an offer: reserves the item, records a deal, opens a
  // conversation, and closes every sibling pending offer (notifying senders).
  async acceptOffer(offerId: string, userId: string) {
    const [offer] = await this.db
      .select({
        id: inventoryOffersTable.id,
        itemId: inventoryOffersTable.itemId,
        ownerId: inventoryOffersTable.ownerId,
        senderId: inventoryOffersTable.senderId,
        amount: inventoryOffersTable.amount,
        status: inventoryOffersTable.status,
      })
      .from(inventoryOffersTable)
      .where(eq(inventoryOffersTable.id, offerId))
      .limit(1);

    if (!offer) throw new NotFoundException('Offer not found');
    if (offer.ownerId !== userId) {
      throw new ForbiddenException('Not your offer to accept');
    }
    if (offer.status !== 'pending') {
      throw new BadRequestException('Offer is no longer pending');
    }

    const now = new Date();

    const item = await this.reserveItem(offer.itemId, offer.ownerId, now);
    if (!item) {
      throw new BadRequestException('Item is no longer available');
    }

    // Flip this offer to accepted. If the guard misses (already handled) undo
    // the reservation so the item is not stranded.
    const accepted = await this.db
      .update(inventoryOffersTable)
      .set({ status: 'accepted', updatedAt: now })
      .where(
        and(
          eq(inventoryOffersTable.id, offerId),
          eq(inventoryOffersTable.status, 'pending'),
        ),
      )
      .returning({ id: inventoryOffersTable.id });

    if (accepted.length === 0) {
      await this.releaseItem(offer.itemId);
      throw new BadRequestException('Offer is no longer pending');
    }

    return this.settleAgreedDeal({
      offerId: offer.id,
      itemId: offer.itemId,
      ownerId: offer.ownerId,
      buyerId: offer.senderId,
      amount: offer.amount,
      item,
      now,
      systemText:
        `Offer accepted — agreed price £${offer.amount.toLocaleString()} for the ${item.brand} ${item.model}. ` +
        `Completion happens directly between the two dealers, off-platform.`,
      notify: {
        userId: offer.senderId,
        type: 'offer_accepted',
        message: `Your £${offer.amount.toLocaleString()} offer on the ${item.brand} ${item.model} was accepted.`,
      },
    });
  }

  // A dealer agrees the asking price outright, with no negotiation. The outcome
  // is deliberately indistinguishable from an offer the owner accepted — same
  // reservation, same deal row, same conversation — so messaging, disputes and
  // review eligibility all behave identically. No payment is involved; like
  // every deal here, completion happens off-platform.
  async buyAtAskingPrice(
    itemId: string,
    buyerId: string,
    dto: BuyAtAskingPriceDto,
  ) {
    const [item] = await this.db
      .select({
        dealerId: dealerInventoryTable.dealerId,
        status: dealerInventoryTable.status,
        askingPrice: dealerInventoryTable.askingPrice,
        brand: dealerInventoryTable.brand,
        model: dealerInventoryTable.model,
      })
      .from(dealerInventoryTable)
      .where(eq(dealerInventoryTable.id, itemId))
      .limit(1);

    if (!item) throw new NotFoundException('Inventory item not found');

    const blocked = buyNowBlockReason({
      viewerId: buyerId,
      ownerId: item.dealerId,
      status: item.status,
      askingPrice: item.askingPrice,
    });
    if (blocked === 'own_item') {
      throw new ForbiddenException('Cannot buy your own item');
    }
    // Reached by a double-click or a retry after a timeout as well as by a
    // genuine loser, since the winner has already flipped the item to reserved.
    if (blocked === 'unavailable') {
      return this.existingDealOrThrow(itemId, buyerId);
    }
    if (blocked === 'no_price') {
      throw new BadRequestException('This item has no asking price');
    }

    // The owner can edit the asking price between the page loading and the
    // dealer confirming. Agreeing a price the buyer never saw is not a
    // confirmation, so send them back to re-confirm against the new figure.
    if (dto.expectedPrice !== item.askingPrice) {
      throw new BadRequestException({
        statusCode: 400,
        code: PRICE_CHANGED,
        askingPrice: item.askingPrice,
        message: 'The asking price has changed.',
      });
    }

    const now = new Date();

    // Reserve BEFORE writing anything else. A dealer who loses this race must
    // leave no trace: an offer row inserted first would be swept by the winner
    // and its sender told their own purchase went to another dealer.
    const reserved = await this.reserveItem(itemId, item.dealerId, now);
    if (!reserved) return this.existingDealOrThrow(itemId, buyerId);

    // Recorded as an already-accepted offer so the purchase shows in the
    // buyer's sent offers and the deal has the same shape as a negotiated one.
    const [offer] = await this.db
      .insert(inventoryOffersTable)
      .values({
        itemId,
        ownerId: item.dealerId,
        senderId: buyerId,
        amount: item.askingPrice,
        status: 'accepted',
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: inventoryOffersTable.id });

    try {
      return await this.settleAgreedDeal({
        offerId: offer.id,
        itemId,
        ownerId: item.dealerId,
        buyerId,
        amount: dto.expectedPrice,
        item: reserved,
        now,
        systemText:
          `Asking price agreed — £${dto.expectedPrice.toLocaleString()} for the ${reserved.brand} ${reserved.model}. ` +
          `Completion happens directly between the two dealers, off-platform.`,
        notify: {
          userId: item.dealerId,
          type: 'item_purchased',
          message: `Your ${reserved.brand} ${reserved.model} was bought at the £${dto.expectedPrice.toLocaleString()} asking price.`,
        },
      });
    } catch (err) {
      // None of this runs in a transaction, so a failure partway through would
      // otherwise strand the item reserved forever with no deal — and a
      // reserved item cannot even be deleted. Only unwind when no deal landed:
      // a failure after that point (a notification, the socket emit) must not
      // undo a sale that actually happened.
      const [deal] = await this.db
        .select({ id: dealsTable.id })
        .from(dealsTable)
        .where(eq(dealsTable.offerId, offer.id))
        .limit(1);

      if (!deal) {
        await this.releaseItem(itemId);
        await this.db
          .update(inventoryOffersTable)
          .set({ status: 'withdrawn', updatedAt: new Date() })
          .where(eq(inventoryOffersTable.id, offer.id));
      }
      throw err;
    }
  }

  // The atomic gate that makes agreeing a deal safe under the two-backend
  // setup: one guarded UPDATE, so at most one caller can ever flip an item out
  // of 'available'. Returns the item snapshot, or null when the caller lost.
  private async reserveItem(itemId: string, ownerId: string, now: Date) {
    const reserved = await this.db
      .update(dealerInventoryTable)
      .set({ status: 'reserved', updatedAt: now })
      .where(
        and(
          eq(dealerInventoryTable.id, itemId),
          eq(dealerInventoryTable.dealerId, ownerId),
          eq(dealerInventoryTable.status, 'available'),
        ),
      )
      .returning({
        brand: dealerInventoryTable.brand,
        model: dealerInventoryTable.model,
        reference: dealerInventoryTable.reference,
      });

    return reserved[0] ?? null;
  }

  // Undo a reservation this request made. Guarded on 'reserved' so it can never
  // stomp a status the owner set in the meantime.
  private async releaseItem(itemId: string) {
    await this.db
      .update(dealerInventoryTable)
      .set({ status: 'available', updatedAt: new Date() })
      .where(
        and(
          eq(dealerInventoryTable.id, itemId),
          eq(dealerInventoryTable.status, 'reserved'),
        ),
      );
  }

  // The item is not buyable. If this dealer is the one who bought it — a
  // double-click, or a retry after a timeout — hand back their own deal rather
  // than telling them the item they just agreed has vanished. Anyone else
  // genuinely lost it, and gets a code the UI shows as a plain outcome.
  private async existingDealOrThrow(itemId: string, buyerId: string) {
    const [deal] = await this.db
      .select({
        dealId: dealsTable.id,
        conversationId: dealsTable.conversationId,
      })
      .from(dealsTable)
      .where(
        and(
          eq(dealsTable.itemId, itemId),
          eq(dealsTable.buyerId, buyerId),
          eq(dealsTable.status, 'accepted'),
        ),
      )
      .limit(1);

    if (deal) return deal;

    throw new BadRequestException({
      statusCode: 400,
      code: ITEM_UNAVAILABLE,
      message: 'This item is no longer available.',
    });
  }

  // Everything a reserved item needs to become an agreed deal: the conversation,
  // the deal record, the closing of rival offers, the in-conversation note and
  // the counterparty notification. Shared by offer acceptance and buy-now so the
  // two produce genuinely identical records. Callers must have reserved the item
  // and settled the offer row's status first.
  private async settleAgreedDeal(params: {
    offerId: string;
    itemId: string;
    ownerId: string;
    buyerId: string;
    amount: number;
    item: { brand: string; model: string; reference: string };
    now: Date;
    systemText: string;
    notify: { userId: string; type: string; message: string };
  }) {
    const { offerId, itemId, ownerId, buyerId, amount, item, now } = params;

    const conversation = await this.messages.ensureConversation(
      ownerId,
      buyerId,
    );

    const [deal] = await this.db
      .insert(dealsTable)
      .values({
        offerId,
        itemId,
        ownerId,
        buyerId,
        agreedPrice: amount,
        brand: item.brand,
        model: item.model,
        reference: item.reference,
        conversationId: conversation.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: dealsTable.id });

    // Close sibling pending offers on the same item and tell their senders.
    const closed = await this.db
      .update(inventoryOffersTable)
      .set({ status: 'declined', updatedAt: now })
      .where(
        and(
          eq(inventoryOffersTable.itemId, itemId),
          eq(inventoryOffersTable.status, 'pending'),
          ne(inventoryOffersTable.id, offerId),
        ),
      )
      .returning({
        id: inventoryOffersTable.id,
        senderId: inventoryOffersTable.senderId,
      });

    for (const sibling of siblingsToNotify(closed, buyerId)) {
      await this.notifications.createAndEmit(
        sibling.senderId,
        'offer_closed',
        `The ${item.brand} ${item.model} you offered on has been reserved for another dealer.`,
        { link: '/dealer/offers?tab=sent', offerId: sibling.id },
      );
    }

    // Post an in-conversation note recording the agreed price and that
    // completion happens off-platform, then push it over the socket.
    const message = await this.messages.sendMessage(ownerId, {
      conversationId: conversation.id,
      text: params.systemText,
      type: 'deal_accepted',
      metadata: { dealId: deal.id, agreedPrice: amount },
    });
    this.gateway.emitMessageCreated([message.senderId, message.receiverId], {
      message,
    });

    await this.notifications.createAndEmit(
      params.notify.userId,
      params.notify.type,
      params.notify.message,
      { link: `/dealer/deals/${deal.id}`, dealId: deal.id },
    );

    return { dealId: deal.id, conversationId: conversation.id };
  }

  // ─── Deals ───────────────────────────────────────────────────────────────

  // Every deal the viewer is party to (as owner or buyer), newest first.
  async findDeals(userId: string) {
    const counterparty = alias(userTable, 'counterparty_user');
    const rows = await this.db
      .select({
        id: dealsTable.id,
        agreedPrice: dealsTable.agreedPrice,
        brand: dealsTable.brand,
        model: dealsTable.model,
        reference: dealsTable.reference,
        status: dealsTable.status,
        conversationId: dealsTable.conversationId,
        ownerId: dealsTable.ownerId,
        buyerId: dealsTable.buyerId,
        createdAt: dealsTable.createdAt,
        photos: dealerInventoryTable.photos,
        counterpartyName: counterparty.name,
        // Whether the viewer has already left their review of this deal — drives
        // the "not reviewed" tag on the deals list.
        reviewed: sql<boolean>`${reviewsTable.id} IS NOT NULL`,
      })
      .from(dealsTable)
      .leftJoin(
        dealerInventoryTable,
        eq(dealerInventoryTable.id, dealsTable.itemId),
      )
      .leftJoin(
        reviewsTable,
        and(
          eq(reviewsTable.dealId, dealsTable.id),
          eq(reviewsTable.reviewerId, userId),
        ),
      )
      .innerJoin(
        counterparty,
        eq(
          counterparty.id,
          sql`CASE WHEN ${dealsTable.ownerId} = ${userId} THEN ${dealsTable.buyerId} ELSE ${dealsTable.ownerId} END`,
        ),
      )
      .where(or(eq(dealsTable.ownerId, userId), eq(dealsTable.buyerId, userId)))
      .orderBy(desc(dealsTable.createdAt));

    return rows.map(({ ownerId, ...r }) => ({
      ...r,
      role: ownerId === userId ? ('owner' as const) : ('buyer' as const),
    }));
  }

  // One deal with counterparty identity, conversation link and any open dispute.
  async findDeal(dealId: string, userId: string) {
    const [deal] = await this.findDealRows(dealId);
    if (!deal) throw new NotFoundException('Deal not found');
    if (deal.ownerId !== userId && deal.buyerId !== userId) {
      throw new ForbiddenException('Not your deal');
    }

    const [counterparty] = await this.db
      .select({ name: userTable.name })
      .from(userTable)
      .where(
        eq(userTable.id, deal.ownerId === userId ? deal.buyerId : deal.ownerId),
      )
      .limit(1);

    const [dispute] = await this.db
      .select({
        id: dealDisputesTable.id,
        status: dealDisputesTable.status,
        createdAt: dealDisputesTable.createdAt,
      })
      .from(dealDisputesTable)
      .where(eq(dealDisputesTable.dealId, dealId))
      .orderBy(desc(dealDisputesTable.createdAt))
      .limit(1);

    // The viewer's own review of this deal, if any — drives the "leave a review"
    // vs "you reviewed this deal" state on the deal page.
    const [myReview] = await this.db
      .select({
        id: reviewsTable.id,
        rating: reviewsTable.rating,
        outcome: reviewsTable.outcome,
      })
      .from(reviewsTable)
      .where(
        and(
          eq(reviewsTable.dealId, dealId),
          eq(reviewsTable.reviewerId, userId),
        ),
      )
      .limit(1);

    return {
      ...deal,
      role: deal.ownerId === userId ? ('owner' as const) : ('buyer' as const),
      counterpartyId: deal.ownerId === userId ? deal.buyerId : deal.ownerId,
      counterpartyName: counterparty?.name ?? 'Unknown',
      dispute: dispute ?? null,
      myReview: myReview ?? null,
    };
  }

  private findDealRows(dealId: string) {
    return this.db
      .select({
        id: dealsTable.id,
        agreedPrice: dealsTable.agreedPrice,
        brand: dealsTable.brand,
        model: dealsTable.model,
        reference: dealsTable.reference,
        status: dealsTable.status,
        conversationId: dealsTable.conversationId,
        ownerId: dealsTable.ownerId,
        buyerId: dealsTable.buyerId,
        itemId: dealsTable.itemId,
        createdAt: dealsTable.createdAt,
      })
      .from(dealsTable)
      .where(eq(dealsTable.id, dealId))
      .limit(1);
  }

  // Owner marks an accepted deal complete (item sold). Off-platform handshake.
  async completeDeal(dealId: string, userId: string) {
    return this.resolveDeal(dealId, userId, 'completed');
  }

  // Owner cancels an accepted deal — the item returns to available.
  async cancelDeal(dealId: string, userId: string) {
    return this.resolveDeal(dealId, userId, 'cancelled');
  }

  private async resolveDeal(
    dealId: string,
    userId: string,
    target: 'completed' | 'cancelled',
  ) {
    const [deal] = await this.findDealRows(dealId);
    if (!deal) throw new NotFoundException('Deal not found');
    if (deal.ownerId !== userId) {
      throw new ForbiddenException('Only the item owner can do this');
    }
    if (deal.status !== 'accepted') {
      throw new BadRequestException('Deal is no longer open');
    }

    const now = new Date();
    const result = await this.db
      .update(dealsTable)
      .set({ status: target, updatedAt: now })
      .where(and(eq(dealsTable.id, dealId), eq(dealsTable.status, 'accepted')))
      .returning({ id: dealsTable.id });

    if (result.length === 0) {
      throw new BadRequestException('Deal is no longer open');
    }

    // Move the underlying item: sold on completion, back to available on
    // cancel. Guarded on 'reserved' so a manual edit in between is respected.
    if (deal.itemId) {
      await this.db
        .update(dealerInventoryTable)
        .set({
          status: target === 'completed' ? 'sold' : 'available',
          updatedAt: now,
        })
        .where(
          and(
            eq(dealerInventoryTable.id, deal.itemId),
            eq(dealerInventoryTable.status, 'reserved'),
          ),
        );
    }

    await this.notifications.createAndEmit(
      deal.buyerId,
      target === 'completed' ? 'deal_completed' : 'deal_cancelled',
      target === 'completed'
        ? `The deal on the ${deal.brand} ${deal.model} was marked complete.`
        : `The deal on the ${deal.brand} ${deal.model} was cancelled.`,
      { link: `/dealer/deals/${deal.id}`, dealId: deal.id },
    );

    return { ok: true, status: target };
  }

  // ─── Reviews ───────────────────────────────────────────────────────────────

  // A deal party leaves one review of the counterparty. The deal record is the
  // proof-of-interaction anchor; the unique (deal, reviewer) constraint is the
  // real "one per party" guard across the two backends. A 'backed_out' outcome
  // bumps the subject's reputation counter in the same transaction.
  async createReview(dealId: string, userId: string, dto: CreateReviewDto) {
    const [deal] = await this.findDealRows(dealId);
    if (!deal) throw new NotFoundException('Deal not found');

    const subjectId = reviewSubject({
      viewerId: userId,
      ownerId: deal.ownerId,
      buyerId: deal.buyerId,
    });
    if (!subjectId) throw new ForbiddenException('Not your deal');

    const inserted = await this.db.transaction(async (tx) => {
      const rows = await tx
        .insert(reviewsTable)
        .values({
          dealId,
          reviewerId: userId,
          subjectId,
          rating: dto.rating,
          comment: dto.comment,
          outcome: dto.outcome,
        })
        .onConflictDoNothing({
          target: [reviewsTable.dealId, reviewsTable.reviewerId],
        })
        .returning({ id: reviewsTable.id });

      if (rows.length === 0) return null;

      if (dto.outcome === 'backed_out') {
        await tx
          .update(userTable)
          .set({ backoutCount: sql`${userTable.backoutCount} + 1` })
          .where(eq(userTable.id, subjectId));
      }

      return rows[0];
    });

    if (!inserted) {
      throw new BadRequestException('You have already reviewed this deal');
    }

    await this.notifications.createAndEmit(
      subjectId,
      'review_received',
      `You received a review on the ${deal.brand} ${deal.model} deal.`,
      { link: `/dealer/deals/${dealId}`, dealId },
    );

    // A backout flag on the subject is a strike against every dealer currently
    // vouching for them. Warn each so they can revoke their remaining exposure
    // before a second strike costs them their Established standing. Runs in the
    // single request handler, so no cross-instance dedupe is needed.
    if (dto.outcome === 'backed_out') {
      const vouchers = await this.vouches.getVouchedBy(subjectId);
      for (const voucher of vouchers) {
        await this.notifications.createAndEmit(
          voucher.dealerId,
          'vouch_backout',
          `A dealer you vouched for backed out of a deal. This counts as a strike against your standing.`,
          { link: '/dealer/vouches' },
        );
      }
    }

    return { id: inserted.id };
  }

  // How many deals between the viewer and a given dealer the viewer has not yet
  // reviewed. Powers the "unreviewed deals" signpost on the dealer profile, which
  // links back to the deals list where each deal is reviewed with full context —
  // reviewing from the profile alone is ambiguous when several deals exist.
  async getReviewableDealCount(userId: string, dealerId: string) {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(dealsTable)
      .leftJoin(
        reviewsTable,
        and(
          eq(reviewsTable.dealId, dealsTable.id),
          eq(reviewsTable.reviewerId, userId),
        ),
      )
      .where(
        and(
          isNull(reviewsTable.id),
          or(
            and(
              eq(dealsTable.ownerId, userId),
              eq(dealsTable.buyerId, dealerId),
            ),
            and(
              eq(dealsTable.buyerId, userId),
              eq(dealsTable.ownerId, dealerId),
            ),
          ),
        ),
      );

    return { count: row?.count ?? 0 };
  }

  // The reviewed dealer's one public reply, shown inline beneath the review.
  // Editable — posting again overwrites in place. Only the review's subject may
  // reply, and not to a removed review.
  async replyToReview(reviewId: string, userId: string, dto: ReplyReviewDto) {
    const [review] = await this.db
      .select({
        id: reviewsTable.id,
        subjectId: reviewsTable.subjectId,
        removedAt: reviewsTable.removedAt,
      })
      .from(reviewsTable)
      .where(eq(reviewsTable.id, reviewId))
      .limit(1);

    if (!review) throw new NotFoundException('Review not found');
    if (review.subjectId !== userId) {
      throw new ForbiddenException('Only the reviewed dealer can reply');
    }
    if (review.removedAt) {
      throw new BadRequestException('This review has been removed');
    }

    await this.db
      .update(reviewsTable)
      .set({ reply: dto.reply.trim(), repliedAt: new Date() })
      .where(eq(reviewsTable.id, reviewId));

    return { ok: true };
  }

  // The reviewed dealer escalates a review (or backout flag — same row) to
  // admin. One contest per review, ever — the unique constraint makes the
  // ruling final and blocks re-litigating across two backends. The reviewer is
  // told their review is under admin review, mirroring how deal disputes notify
  // the counterparty.
  async contestReview(reviewId: string, userId: string, dto: ContestReviewDto) {
    const [review] = await this.db
      .select({
        id: reviewsTable.id,
        subjectId: reviewsTable.subjectId,
        reviewerId: reviewsTable.reviewerId,
        removedAt: reviewsTable.removedAt,
        dealId: reviewsTable.dealId,
      })
      .from(reviewsTable)
      .where(eq(reviewsTable.id, reviewId))
      .limit(1);

    if (!review) throw new NotFoundException('Review not found');
    if (review.subjectId !== userId) {
      throw new ForbiddenException('Only the reviewed dealer can contest');
    }
    if (review.removedAt) {
      throw new BadRequestException('This review has been removed');
    }

    const inserted = await this.db
      .insert(reviewContestsTable)
      .values({ reviewId, submitterId: userId, reason: dto.reason.trim() })
      .onConflictDoNothing({ target: [reviewContestsTable.reviewId] })
      .returning({ id: reviewContestsTable.id });

    if (inserted.length === 0) {
      throw new BadRequestException('This review has already been contested');
    }

    await this.notifications.createAndEmit(
      review.reviewerId,
      'review_contested',
      'A review you left is being checked by our team.',
      { link: `/dealer/deals/${review.dealId}`, reviewId },
    );

    return { id: inserted[0].id };
  }

  // The concluded deals for which the viewer has an active "leave a review"
  // prompt: past the same delay the sweep uses, and neither reviewed nor
  // dismissed by the viewer. Powers the dashboard "Reviews pending" card, and
  // mirrors the sweep's gate so the standing card and the one-shot notification
  // describe the same set. Newest-concluded first.
  async getReviewPrompts(userId: string) {
    const hours = await this.settings.getNumber('review_prompt_delay_hours', 1);
    const counterparty = alias(userTable, 'counterparty_user');

    return this.db
      .select({
        id: dealsTable.id,
        brand: dealsTable.brand,
        model: dealsTable.model,
        reference: dealsTable.reference,
        status: dealsTable.status,
        agreedPrice: dealsTable.agreedPrice,
        photos: dealerInventoryTable.photos,
        counterpartyName: counterparty.name,
      })
      .from(dealsTable)
      .leftJoin(
        dealerInventoryTable,
        eq(dealerInventoryTable.id, dealsTable.itemId),
      )
      .leftJoin(
        reviewsTable,
        and(
          eq(reviewsTable.dealId, dealsTable.id),
          eq(reviewsTable.reviewerId, userId),
        ),
      )
      .leftJoin(
        reviewPromptDismissalsTable,
        and(
          eq(reviewPromptDismissalsTable.dealId, dealsTable.id),
          eq(reviewPromptDismissalsTable.userId, userId),
        ),
      )
      .innerJoin(
        counterparty,
        eq(
          counterparty.id,
          sql`CASE WHEN ${dealsTable.ownerId} = ${userId} THEN ${dealsTable.buyerId} ELSE ${dealsTable.ownerId} END`,
        ),
      )
      .where(
        and(
          or(eq(dealsTable.ownerId, userId), eq(dealsTable.buyerId, userId)),
          inArray(dealsTable.status, ['completed', 'cancelled']),
          sql`${dealsTable.updatedAt} < now() - (${hours} * interval '1 hour')`,
          isNull(reviewsTable.id),
          isNull(reviewPromptDismissalsTable.id),
        ),
      )
      .orderBy(desc(dealsTable.updatedAt));
  }

  // Silence the viewer's "leave a review" prompt for one concluded deal without
  // leaving a review. Any party of the deal may dismiss their own prompt; the
  // unique (deal, user) constraint makes a repeat dismissal a no-op.
  async dismissReviewPrompt(dealId: string, userId: string) {
    const [deal] = await this.findDealRows(dealId);
    if (!deal) throw new NotFoundException('Deal not found');
    if (deal.ownerId !== userId && deal.buyerId !== userId) {
      throw new ForbiddenException('Not your deal');
    }

    await this.db
      .insert(reviewPromptDismissalsTable)
      .values({ dealId, userId })
      .onConflictDoNothing({
        target: [
          reviewPromptDismissalsTable.dealId,
          reviewPromptDismissalsTable.userId,
        ],
      });

    return { ok: true };
  }

  // ─── Deal disputes ─────────────────────────────────────────────────────────

  // Either party raises a dispute on a non-cancelled deal. Files become S3
  // evidence URLs. One open dispute at a time.
  async raiseDealDispute(
    dealId: string,
    userId: string,
    dto: RaiseDealDisputeDto,
    files: Express.Multer.File[] = [],
  ) {
    const [deal] = await this.findDealRows(dealId);
    if (!deal) throw new NotFoundException('Deal not found');
    if (deal.ownerId !== userId && deal.buyerId !== userId) {
      throw new ForbiddenException('Not your deal');
    }
    if (deal.status === 'cancelled') {
      throw new BadRequestException(
        'Cannot raise a dispute on a cancelled deal',
      );
    }

    const [openDispute] = await this.db
      .select({ id: dealDisputesTable.id })
      .from(dealDisputesTable)
      .where(
        and(
          eq(dealDisputesTable.dealId, dealId),
          eq(dealDisputesTable.status, 'open'),
        ),
      )
      .limit(1);

    if (openDispute) {
      throw new BadRequestException('This deal is already under dispute');
    }

    if (
      !dto.issueCategory?.trim() ||
      !dto.description?.trim() ||
      !dto.preferredOutcome?.trim()
    ) {
      throw new BadRequestException(
        'issueCategory, description, and preferredOutcome are required',
      );
    }

    let evidenceUrls: string[] = [];
    if (files.length > 0) {
      evidenceUrls = await Promise.all(
        files.map((f) => this.s3.upload(f, 'disputes')),
      );
    }

    const now = new Date();
    await this.db.insert(dealDisputesTable).values({
      dealId,
      submitterId: userId,
      issueCategory: dto.issueCategory.trim(),
      description: dto.description.trim(),
      preferredOutcome: dto.preferredOutcome.trim(),
      evidenceUrls,
      additionalNotes: dto.additionalNotes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    });

    const counterpartyId =
      deal.ownerId === userId ? deal.buyerId : deal.ownerId;
    await this.notifications.createAndEmit(
      counterpartyId,
      'deal_dispute_raised',
      `A dispute was raised on the ${deal.brand} ${deal.model} deal.`,
      { link: `/dealer/deals/${deal.id}`, dealId: deal.id },
    );

    return { ok: true };
  }
}
