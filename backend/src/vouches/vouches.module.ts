import { Module } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { DealerGuard } from '../auth/dealer.guard';
import { NotificationsModule } from '../notifications/notifications.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { VouchesController } from './vouches.controller';
import { VouchesService } from './vouches.service';

@Module({
  imports: [NotificationsModule, PlatformSettingsModule],
  controllers: [VouchesController],
  providers: [VouchesService, AuthGuard, DealerGuard],
  exports: [VouchesService],
})
export class VouchesModule {}
