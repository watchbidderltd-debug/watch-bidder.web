import { Module } from '@nestjs/common';
import { StripeController } from './stripe.controller';
import { StripeWebhookController } from './stripe-webhook.controller';
import { StripeService } from './stripe.service';
import { AuthGuard } from '../auth/auth.guard';

@Module({
  controllers: [StripeController, StripeWebhookController],
  providers: [StripeService, AuthGuard],
  exports: [StripeService],
})
export class StripeModule {}
