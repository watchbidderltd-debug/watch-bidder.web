import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminGuard } from './admin.guard';
import { SuspensionSweepService } from './suspension-sweep.service';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PlatformSettingsModule, NotificationsModule],
  controllers: [AdminController],
  providers: [AdminService, AdminGuard, SuspensionSweepService],
})
export class AdminModule {}
