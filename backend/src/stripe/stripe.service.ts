import {
  BadRequestException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, sql } from 'drizzle-orm';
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

  // ─── Dealer subscription ────────────────────────────────────────────────────

  async createSubscriptionCheckout(userId: string): Promise<string> {
    const customerId = await this.getOrCreateCustomer(userId);
    const priceId = this.config.get<string>('STRIPE_SUBSCRIPTION_PRICE_ID');
    if (!priceId) {
      throw new UnprocessableEntityException(
        'Subscription price not configured.',
      );
    }

    const frontendUrl =
      this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';

    const session = await this.stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${frontendUrl}/dealer/auctions`,
      cancel_url: `${frontendUrl}/dealer`,
      metadata: { userId },
    });

    return session.url as string;
  }

  async createPortalSession(userId: string): Promise<string> {
    const [user] = await this.db
      .select({ stripeCustomerId: userTable.stripeCustomerId })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    if (!user?.stripeCustomerId) {
      throw new UnprocessableEntityException(
        'No billing account found. Please subscribe first.',
      );
    }

    const frontendUrl =
      this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';

    const portalSession = await this.stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${frontendUrl}/dealer`,
    });

    return portalSession.url as string;
  }

  async getSubscriptionInfo(userId: string): Promise<{
    status: string | null;
    approvedAt: Date | null;
    priceGbp: number | null;
    freeAccessEnabled: boolean;
  }> {
    const priceId = this.config.get<string>('STRIPE_SUBSCRIPTION_PRICE_ID');

    const [[user], appResult, price] = await Promise.all([
      this.db
        .select({
          subscriptionStatus: userTable.subscriptionStatus,
          freeAccessEnabled: userTable.freeAccessEnabled,
        })
        .from(userTable)
        .where(eq(userTable.id, userId))
        .limit(1),
      this.db.execute(
        sql`SELECT updated_at FROM dealer_applications
            WHERE user_id = ${userId} AND status = 'approved'
            LIMIT 1`,
      ),
      priceId
        ? this.stripe.prices.retrieve(priceId).catch(() => null)
        : Promise.resolve(null),
    ]);

    const priceGbp =
      price?.unit_amount != null ? price.unit_amount / 100 : null;

    return {
      status: user?.subscriptionStatus ?? null,
      approvedAt: (appResult.rows[0]?.updated_at as Date) ?? null,
      priceGbp,
      freeAccessEnabled: user?.freeAccessEnabled ?? false,
    };
  }

  // Cancels the dealer's Stripe subscription so billing stops. Throws on
  // failure so account deletion does not finalise while billing stays live.
  async cancelSubscription(userId: string): Promise<void> {
    const [user] = await this.db
      .select({ stripeSubscriptionId: userTable.stripeSubscriptionId })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    const subscriptionId = user?.stripeSubscriptionId;
    if (!subscriptionId) {
      return;
    }

    await this.stripe.subscriptions.cancel(subscriptionId);
  }

  async handleWebhookEvent(rawBody: Buffer, signature: string): Promise<void> {
    const webhookSecret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!webhookSecret) {
      throw new UnprocessableEntityException('Webhook secret not configured.');
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let event: any;
    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
      );
    } catch {
      throw new BadRequestException('Invalid Stripe webhook signature.');
    }

    switch (event.type) {
      case 'checkout.session.completed':
        await this.onCheckoutCompleted(event.data.object);
        break;
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await this.onSubscriptionUpdated(event.data.object);
        break;
      case 'customer.subscription.deleted':
        await this.onSubscriptionDeleted(event.data.object);
        break;
      case 'invoice.payment_succeeded':
        await this.onPaymentSucceeded(event.data.object);
        break;
      case 'invoice.payment_failed':
        await this.onPaymentFailed(event.data.object);
        break;
    }
  }

  // ─── Webhook handlers ───────────────────────────────────────────────────────

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async onCheckoutCompleted(session: any): Promise<void> {
    const userId = session.metadata?.userId;
    if (!userId) return;

    await this.db.execute(
      sql`UPDATE "user"
          SET subscription_status = 'active',
              stripe_customer_id = ${session.customer as string},
              stripe_subscription_id = ${session.subscription as string}
          WHERE id = ${userId}`,
    );

    // Ensure the subscription's PM is set as customer default so off-session
    // fee charges can find it via invoice_settings.default_payment_method
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sub = await this.stripe.subscriptions.retrieve(session.subscription as string) as any;
      const pmId = sub.default_payment_method as string | null;
      if (pmId) {
        await this.stripe.customers.update(session.customer as string, {
          invoice_settings: { default_payment_method: pmId },
        });
      }
    } catch (err) {
      console.error('[StripeService] failed to set dealer default PM:', err);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async onSubscriptionUpdated(sub: any): Promise<void> {
    // Map Stripe status to our status — only handle known transitions
    const status =
      sub.status === 'active' || sub.status === 'trialing'
        ? 'active'
        : sub.status === 'past_due'
          ? 'past_due'
          : null;

    if (!status) return;

    await this.db.execute(
      sql`UPDATE "user"
          SET subscription_status = ${status},
              stripe_subscription_id = ${sub.id}
          WHERE stripe_customer_id = ${sub.customer as string}`,
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async onSubscriptionDeleted(sub: any): Promise<void> {
    await this.db.execute(
      sql`UPDATE "user"
          SET subscription_status = 'cancelled'
          WHERE stripe_customer_id = ${sub.customer as string}`,
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async onPaymentSucceeded(invoice: any): Promise<void> {
    await this.db.execute(
      sql`UPDATE "user"
          SET subscription_status = 'active'
          WHERE stripe_customer_id = ${invoice.customer as string}`,
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async onPaymentFailed(invoice: any): Promise<void> {
    // Only flip to past_due after Stripe exhausts all retries.
    // next_payment_attempt is null when no more retries are scheduled.
    if (invoice.next_payment_attempt !== null) return;

    await this.db.execute(
      sql`UPDATE "user"
          SET subscription_status = 'past_due'
          WHERE stripe_customer_id = ${invoice.customer as string}`,
    );
  }

  // ─── Listing fee ────────────────────────────────────────────────────────────

  async chargeListingFee(
    dealerId: string,
    amountPence: number,
    idempotencyKey: string,
  ): Promise<string> {
    const [user] = await this.db
      .select({ stripeCustomerId: userTable.stripeCustomerId })
      .from(userTable)
      .where(eq(userTable.id, dealerId))
      .limit(1);

    if (!user?.stripeCustomerId) {
      throw new UnprocessableEntityException(
        'No billing account found. Subscribe to the dealer plan first.',
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const customer = (await this.stripe.customers.retrieve(
      user.stripeCustomerId,
    )) as any;
    const paymentMethodId =
      (customer.invoice_settings?.default_payment_method as string | null) ??
      null;

    if (!paymentMethodId) {
      throw new UnprocessableEntityException(
        'No payment method on file. Add a card via your subscription settings.',
      );
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const intent: any = await this.stripe.paymentIntents.create(
        {
          amount: amountPence,
          currency: 'gbp',
          customer: user.stripeCustomerId,
          payment_method: paymentMethodId,
          off_session: true,
          confirm: true,
          description: 'Luvore dealer listing fee',
        },
        { idempotencyKey },
      );
      return intent.id as string;
    } catch (err: unknown) {
      const msg =
        (err as { raw?: { message?: string }; message?: string })?.raw
          ?.message ??
        (err as { message?: string })?.message ??
        'Card charge failed';
      throw new UnprocessableEntityException(msg);
    }
  }

  // ─── Shared ─────────────────────────────────────────────────────────────────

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
