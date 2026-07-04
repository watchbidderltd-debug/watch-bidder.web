import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { SuspensionSweepService } from './suspension-sweep.service';
import { AdminUsersService } from './admin-users.service';
import { AdminSuspensionService } from './admin-suspension.service';
import { AdminTransactionsService } from './admin-transactions.service';
import { AdminDisputesService } from './admin-disputes.service';
import { AdminDealDisputesService } from './admin-deal-disputes.service';
import { AdminSettingsService } from './admin-settings.service';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminBidsService } from './admin-bids.service';
import { AdminMessagesService } from './admin-messages.service';
import { AdminActivityService } from './admin-activity.service';
import { AdminAuctionsService } from './admin-auctions.service';
import { AdminReviewContestsService } from './admin-review-contests.service';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StripeModule } from '../stripe/stripe.module';

@Module({
  imports: [PlatformSettingsModule, NotificationsModule, StripeModule],
  controllers: [AdminController],
  providers: [
    AdminGuard,
    AdminSuspensionService,
    AdminUsersService,
    AdminTransactionsService,
    AdminDisputesService,
    AdminDealDisputesService,
    AdminSettingsService,
    AdminDashboardService,
    AdminBidsService,
    AdminMessagesService,
    AdminActivityService,
    AdminAuctionsService,
    AdminReviewContestsService,
    SuspensionSweepService,
  ],
})
export class AdminModule {}
