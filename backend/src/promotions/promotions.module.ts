import { Module } from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminPromotionsController } from './promotions.controller';
import { PromotionsService } from './promotions.service';

@Module({
  imports: [NotificationsModule],
  controllers: [AdminPromotionsController],
  providers: [PromotionsService, AdminGuard],
  exports: [PromotionsService],
})
export class PromotionsModule {}
