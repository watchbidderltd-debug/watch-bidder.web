import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { EasyPostProvider } from './easypost.provider';
import { TrackingService } from './tracking.service';
import { TrackingWebhookController } from './tracking-webhook.controller';
import { TRACKING_PROVIDER } from './tracking.types';

// Provider-agnostic boundary: swapping the tracking provider means binding a
// different class to TRACKING_PROVIDER here — nothing else changes.
@Module({
  imports: [NotificationsModule],
  controllers: [TrackingWebhookController],
  providers: [
    TrackingService,
    { provide: TRACKING_PROVIDER, useClass: EasyPostProvider },
  ],
  exports: [TrackingService],
})
export class TrackingModule {}
