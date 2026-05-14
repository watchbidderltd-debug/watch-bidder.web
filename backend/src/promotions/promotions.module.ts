import { Module } from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { AuthGuard } from '../auth/auth.guard';
import {
  AdminPromotionsController,
  DealerNotificationsController,
} from './promotions.controller';
import { PromotionsService } from './promotions.service';

@Module({
  controllers: [AdminPromotionsController, DealerNotificationsController],
  providers: [PromotionsService, AdminGuard, AuthGuard],
  exports: [PromotionsService],
})
export class PromotionsModule {}
