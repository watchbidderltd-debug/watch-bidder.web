import { Inject, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import Stripe from 'stripe';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { userTable } from '../database/schema';

@Injectable()
export class StripeService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private stripe: any;

  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private config: ConfigService,
  ) {
    this.stripe = new Stripe(this.config.get<string>('STRIPE_SECRET_KEY')!);
  }

  async getSellerCard(
    userId: string,
  ): Promise<{ last4: string; brand: string } | null> {
    const [user] = await this.db
      .select({
        stripePaymentMethodId: userTable.stripePaymentMethodId,
        stripeCardLast4: userTable.stripeCardLast4,
        stripeCardBrand: userTable.stripeCardBrand,
      })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    if (!user?.stripePaymentMethodId) return null;
    return { last4: user.stripeCardLast4!, brand: user.stripeCardBrand! };
  }

  async createSetupIntent(userId: string): Promise<string> {
    const customerId = await this.getOrCreateCustomer(userId);
    const intent = await this.stripe.setupIntents.create({
      customer: customerId,
      payment_method_types: ['card'],
      usage: 'off_session',
    });
    return intent.client_secret!;
  }

  async savePaymentMethod(userId: string, setupIntentId: string): Promise<void> {
    const intent = await this.stripe.setupIntents.retrieve(setupIntentId);

    if (intent.status !== 'succeeded') {
      throw new UnprocessableEntityException('SetupIntent not succeeded');
    }

    const pmId = intent.payment_method as string;
    const pm = await this.stripe.paymentMethods.retrieve(pmId);
    const card = pm.card!;

    // Set as customer default
    await this.stripe.customers.update(intent.customer as string, {
      invoice_settings: { default_payment_method: pmId },
    });

    await this.db
      .update(userTable)
      .set({
        stripePaymentMethodId: pmId,
        stripeCardLast4: card.last4,
        stripeCardBrand: card.brand,
      })
      .where(eq(userTable.id, userId));
  }

  async validatePaymentMethod(userId: string): Promise<void> {
    const [user] = await this.db
      .select({ stripePaymentMethodId: userTable.stripePaymentMethodId })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    if (!user?.stripePaymentMethodId) {
      throw new UnprocessableEntityException(
        'A payment method is required to accept a bid.',
      );
    }

    try {
      const pm = await this.stripe.paymentMethods.retrieve(
        user.stripePaymentMethodId,
      );
      // A detached PM has no customer
      if (!pm.customer) {
        throw new Error('detached');
      }
    } catch {
      throw new UnprocessableEntityException(
        'Your saved card is no longer valid. Please add a new card.',
      );
    }
  }

  private async getOrCreateCustomer(userId: string): Promise<string> {
    const [user] = await this.db
      .select({
        stripeCustomerId: userTable.stripeCustomerId,
        name: userTable.name,
      })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    if (user?.stripeCustomerId) return user.stripeCustomerId;

    const customer = await this.stripe.customers.create({
      name: user?.name || undefined,
      metadata: { userId },
    });

    await this.db
      .update(userTable)
      .set({ stripeCustomerId: customer.id })
      .where(eq(userTable.id, userId));

    return customer.id;
  }
}
