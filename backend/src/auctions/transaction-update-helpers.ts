import { BadRequestException } from '@nestjs/common';
import type { DrizzleDB } from '../database/database.module';
import type { NotificationsService } from '../notifications/notifications.service';
import { emitTransactionEvent } from './auction-utils';
import { txLink } from './notification-helpers';

export type NotificationContext = {
  sellerId: string;
  dealerId: string;
  audience: string;
  brand: string;
  model: string;
};

export function validateStatusTransition(
  actor: 'seller' | 'dealer',
  currentStatus: string,
  fulfilmentMethod: string | null,
  requestedStatus: string,
): void {
  const isMeetup = fulfilmentMethod === 'meetup';
  const isShip = fulfilmentMethod === 'ship';
  const isCurrent = (...states: string[]) => states.includes(currentStatus);

  switch (requestedStatus) {
    case 'fulfilment_selected': {
      if (actor !== 'seller' || !isCurrent('deal_agreed', 'pending')) {
        throw new BadRequestException(
          'Invalid transition to fulfilment_selected',
        );
      }
      break;
    }
    case 'payment': {
      if (actor !== 'dealer' || !isShip || !isCurrent('verification')) {
        throw new BadRequestException('Invalid transition to payment');
      }
      break;
    }
    case 'delivery': {
      if (
        actor !== 'seller' ||
        !isShip ||
        !isCurrent('shipping', 'fulfilment_selected')
      ) {
        throw new BadRequestException('Invalid transition to delivery');
      }
      break;
    }
    case 'verification': {
      if (actor !== 'dealer' || !isShip || !isCurrent('delivery')) {
        throw new BadRequestException('Invalid transition to verification');
      }
      break;
    }
    case 'verify_watch': {
      if (
        actor !== 'dealer' ||
        !isMeetup ||
        !isCurrent('fulfilment_selected')
      ) {
        throw new BadRequestException('Invalid transition to verify_watch');
      }
      break;
    }
    case 'complete': {
      if (isShip) {
        if (actor !== 'seller' || !isCurrent('payment')) {
          throw new BadRequestException(
            'Invalid transition to complete from shipping path',
          );
        }
      } else if (isMeetup) {
        if (actor !== 'dealer' || !isCurrent('verify_watch')) {
          throw new BadRequestException(
            'Invalid transition to complete from meetup path',
          );
        }
      } else {
        throw new BadRequestException(
          'Fulfilment method must be selected before completion',
        );
      }
      break;
    }
    default:
      throw new BadRequestException(
        `Unsupported status transition target: ${requestedStatus}`,
      );
  }
}

export function buildUpdateEmitters(
  db: DrizzleDB,
  tx: {
    status: string;
    fulfilmentMethod: string | null;
    paymentStatus: string | null;
    trackingCarrier: string | null;
    deliveredAt: Date | null;
    verifiedAt: Date | null;
    meetupProposal: unknown;
    meetupDetails: unknown;
  },
  data: Record<string, unknown>,
  transactionId: string,
  actor: 'seller' | 'dealer',
  isCompletion: boolean,
  notifications: NotificationsService,
  ctx: NotificationContext,
): Array<() => Promise<void>> {
  const emitters: Array<() => Promise<void>> = [];

  const watch = `${ctx.brand} ${ctx.model}`;
  // Push a lifecycle notification for the recipient. Link resolves to the
  // recipient's own role route; dedupeKey makes it safe under retries.
  const notify = (
    recipientId: string,
    type: string,
    message: string,
    dedupeKey?: string,
  ) =>
    emitters.push(() =>
      notifications.createAndEmit(
        recipientId,
        type,
        message,
        {
          transactionId,
          link: txLink(
            {
              id: transactionId,
              sellerId: ctx.sellerId,
              audience: ctx.audience,
            },
            recipientId,
          ),
        },
        dedupeKey,
      ),
    );

  const newFulfilment = data.fulfilmentMethod as string | undefined;
  if (!tx.fulfilmentMethod && newFulfilment) {
    const method = newFulfilment === 'ship' ? 'Ship by Post' : 'Meet in Person';
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'fulfilment_selected',
        `Seller selected fulfilment: ${method}`,
      ),
    );
    const label = newFulfilment === 'ship' ? 'ship' : 'meetup';
    notify(
      ctx.dealerId,
      'fulfilment_selected',
      `The seller chose ${label} for ${watch}.`,
      `fulfilment_selected:${transactionId}`,
    );
  }

  const newPaymentStatus = data.paymentStatus as string | undefined;
  if (!tx.paymentStatus && newPaymentStatus === 'sent') {
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'payment_sent',
        'Dealer marked payment as sent',
      ),
    );
    notify(
      ctx.sellerId,
      'payment_sent',
      'The dealer marked payment as sent.',
      `payment_sent:${transactionId}`,
    );
  }
  if (tx.paymentStatus !== 'received' && newPaymentStatus === 'received') {
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'payment_confirmed',
        'Seller confirmed payment received',
      ),
    );
    notify(
      ctx.dealerId,
      'payment_received',
      'The seller confirmed payment received.',
      `payment_received:${transactionId}`,
    );
  }

  const newCarrier = data.trackingCarrier as string | undefined;
  const newTrackingNum = data.trackingNumber as string | undefined;
  if (newCarrier) {
    if (!tx.trackingCarrier) {
      emitters.push(() =>
        emitTransactionEvent(
          db,
          transactionId,
          actor,
          'tracking_submitted',
          `Seller submitted tracking: ${newCarrier} ${newTrackingNum ?? ''}`,
        ),
      );
      notify(
        ctx.dealerId,
        'shipment_shipped',
        `Your watch has shipped — ${newCarrier} ${newTrackingNum ?? ''}`.trim() +
          '.',
        `shipment_shipped:${transactionId}`,
      );
    } else {
      emitters.push(() =>
        emitTransactionEvent(
          db,
          transactionId,
          actor,
          'tracking_updated',
          `Seller updated tracking: ${newCarrier} ${newTrackingNum ?? ''}`,
        ),
      );
    }
  }

  if (!tx.deliveredAt && data.deliveredAt) {
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'delivery_confirmed',
        'Dealer confirmed delivery received',
      ),
    );
    notify(
      ctx.sellerId,
      'shipment_delivered',
      'The dealer confirmed the watch was delivered.',
      `shipment_delivered:${transactionId}`,
    );
  }

  // Verification window opens (ship path: dealer moves delivery -> verification).
  if (data.status === 'verification' && tx.status !== 'verification') {
    notify(
      ctx.sellerId,
      'verification_started',
      "The dealer is verifying your watch. You'll be updated within 48 hours.",
      `verification_started:${transactionId}`,
    );
  }

  if (!tx.verifiedAt && data.verifiedAt && !data.autoAcceptedAt) {
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'watch_verified',
        'Dealer accepted the watch',
      ),
    );
  }

  const newProposal = data.meetupProposal as
    | { status?: string; location?: string; dateTime?: string }
    | null
    | undefined;

  if (newProposal && newProposal.status === 'pending') {
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'meetup_proposed',
        `Seller proposed meetup at ${newProposal.location} — ${newProposal.dateTime}`,
      ),
    );
    notify(
      ctx.dealerId,
      'meetup_proposed',
      `The seller proposed a meetup: ${newProposal.location}, ${newProposal.dateTime}.`,
      `meetup_proposed:${transactionId}:${newProposal.dateTime}`,
    );
  }
  if (newProposal?.status === 'accepted' && !tx.meetupDetails) {
    const actorLabel = actor === 'dealer' ? 'Dealer' : 'Seller';
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'meetup_accepted',
        `${actorLabel} accepted meetup`,
      ),
    );
    notify(
      ctx.sellerId,
      'meetup_accepted',
      'The dealer accepted the meetup.',
      `meetup_accepted:${transactionId}:${newProposal.dateTime}`,
    );
  }

  const currentProposal = tx.meetupProposal as {
    status?: string;
    dateTime?: string;
  } | null;

  if (
    newProposal?.status === 'declined' &&
    currentProposal?.status === 'pending'
  ) {
    const actorLabel = actor === 'dealer' ? 'Dealer' : 'Seller';
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'meetup_declined',
        `${actorLabel} declined meetup`,
      ),
    );
    notify(
      ctx.sellerId,
      'meetup_declined',
      'The dealer declined the meetup — propose a new time.',
      `meetup_declined:${transactionId}:${newProposal.dateTime}`,
    );
  }

  if (data.meetupProposal === null && currentProposal?.status === 'pending') {
    const actorLabel = actor === 'dealer' ? 'Dealer' : 'Seller';
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'meetup_declined',
        `${actorLabel} declined meetup`,
      ),
    );
    notify(
      ctx.sellerId,
      'meetup_declined',
      'The dealer declined the meetup — propose a new time.',
      `meetup_declined:${transactionId}:${currentProposal.dateTime}`,
    );
  }

  if (isCompletion) {
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        'system',
        'transaction_complete',
        'Transaction complete',
      ),
    );
    notify(
      ctx.sellerId,
      'transaction_completed',
      `Your transaction for ${watch} is complete.`,
      `transaction_completed:${transactionId}:seller`,
    );
    notify(
      ctx.dealerId,
      'transaction_completed',
      `Your transaction for ${watch} is complete.`,
      `transaction_completed:${transactionId}:dealer`,
    );
  }

  return emitters;
}
