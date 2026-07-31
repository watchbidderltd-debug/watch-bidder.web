import { Module } from '@nestjs/common';
import { AuctionsController } from './auctions.controller';
import { DealerController } from './dealer.controller';
import { AuctionsService } from './auctions.service';
import { BidsService } from './bids.service';
import { TransactionsService } from './transactions.service';
import { RevisedPriceService } from './revised-price.service';
import { AuthGuard } from '../auth/auth.guard';
import { DealerGuard } from '../auth/dealer.guard';
import { S3Module } from '../s3/s3.module';
import { PostcodesModule } from '../postcodes/postcodes.module';
import { StripeModule } from '../stripe/stripe.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';
import { PromotionsModule } from '../promotions/promotions.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TrackingModule } from '../tracking/tracking.module';
import { AuctionSweepService } from './auction-sweep.service';

@Module({
  imports: [
    S3Module,
    PostcodesModule,
    StripeModule,
    PlatformSettingsModule,
    PromotionsModule,
    NotificationsModule,
    TrackingModule,
  ],
  controllers: [AuctionsController, DealerController],
  providers: [
    AuctionsService,
    BidsService,
    TransactionsService,
    RevisedPriceService,
    AuctionSweepService,
    AuthGuard,
    DealerGuard,
  ],
  exports: [AuctionsService],
})
export class AuctionsModule {}
