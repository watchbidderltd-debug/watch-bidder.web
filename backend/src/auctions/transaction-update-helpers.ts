import { BadRequestException } from '@nestjs/common';
import type { DrizzleDB } from '../database/database.module';
import { emitTransactionEvent } from './auction-utils';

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
): Array<() => Promise<void>> {
  const emitters: Array<() => Promise<void>> = [];

  const newFulfilment = data.fulfilmentMethod as string | undefined;
  if (!tx.fulfilmentMethod && newFulfilment) {
    const method =
      newFulfilment === 'ship' ? 'Ship by Post' : 'Meet in Person';
    emitters.push(() =>
      emitTransactionEvent(
        db,
        transactionId,
        actor,
        'fulfilment_selected',
        `Seller selected fulfilment: ${method}`,
      ),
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
  }

  const currentProposal = tx.meetupProposal as { status?: string } | null;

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
  }

  return emitters;
}
