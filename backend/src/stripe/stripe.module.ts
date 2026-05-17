import { Module } from '@nestjs/common';
import { StripeController } from './stripe.controller';
import { StripeWebhookController } from './stripe-webhook.controller';
import { StripeService } from './stripe.service';
import { FeeService } from './fee.service';
import { AuthGuard } from '../auth/auth.guard';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';

@Module({
  imports: [PlatformSettingsModule],
  controllers: [StripeController, StripeWebhookController],
  providers: [StripeService, FeeService, AuthGuard],
  exports: [StripeService, FeeService],
})
export class StripeModule {}
