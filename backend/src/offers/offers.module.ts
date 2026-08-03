import { Module } from '@nestjs/common';
import { DealerGuard } from '../auth/dealer.guard';
import { MessagesModule } from '../messages/messages.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { S3Module } from '../s3/s3.module';
import { VouchesModule } from '../vouches/vouches.module';
import { OffersController } from './offers.controller';
import { OffersService } from './offers.service';
import { ReviewPromptSweepService } from './review-prompt-sweep.service';

@Module({
  imports: [
    MessagesModule,
    NotificationsModule,
    PlatformSettingsModule,
    S3Module,
    VouchesModule,
  ],
  controllers: [OffersController],
  providers: [OffersService, ReviewPromptSweepService, DealerGuard],
})
export class OffersModule {}
