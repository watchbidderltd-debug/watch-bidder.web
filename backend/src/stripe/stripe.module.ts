import { Module } from '@nestjs/common';
import { StripeController } from './stripe.controller';
import { StripeWebhookController } from './stripe-webhook.controller';
import { StripeService } from './stripe.service';
import { FeeService } from './fee.service';
import { AuthGuard } from '../auth/auth.guard';

@Module({
  controllers: [StripeController, StripeWebhookController],
  providers: [StripeService, FeeService, AuthGuard],
  exports: [StripeService, FeeService],
})
export class StripeModule {}
