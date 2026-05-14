import { Module } from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { AuthGuard } from '../auth/auth.guard';
import { MessagesModule } from '../messages/messages.module';
import {
  AdminPromotionsController,
  DealerNotificationsController,
} from './promotions.controller';
import { PromotionsService } from './promotions.service';

@Module({
  imports: [MessagesModule],
  controllers: [AdminPromotionsController, DealerNotificationsController],
  providers: [PromotionsService, AdminGuard, AuthGuard],
  exports: [PromotionsService],
})
export class PromotionsModule {}
