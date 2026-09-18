import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { DatabaseModule } from './database/database.module';
import { S3Module } from './s3/s3.module';
import { AuctionsModule } from './auctions/auctions.module';
import { UsersModule } from './users/users.module';
import { WatchRecognitionModule } from './watch-recognition/watch-recognition.module';
import { FunnelDraftsModule } from './funnel-drafts/funnel-drafts.module';
import { PostcodesModule } from './postcodes/postcodes.module';
import { AdminModule } from './admin/admin.module';
import { MessagesModule } from './messages/messages.module';
import { StripeModule } from './stripe/stripe.module';
import { PromotionsModule } from './promotions/promotions.module';
import { NotificationsModule } from './notifications/notifications.module';
import { DealerDocumentsModule } from './dealer-documents/dealer-documents.module';
import { MailModule } from './mail/mail.module';
import { TrackingModule } from './tracking/tracking.module';
import { InventoryModule } from './inventory/inventory.module';
import { OffersModule } from './offers/offers.module';
import { SearchModule } from './search/search.module';
import { RecentViewsModule } from './recent-views/recent-views.module';
import { SupportModule } from './support/support.module';
import { VouchesModule } from './vouches/vouches.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    MailModule,
    DatabaseModule,
    S3Module,
    AuctionsModule,
    UsersModule,
    WatchRecognitionModule,
    FunnelDraftsModule,
    PostcodesModule,
    AdminModule,
    MessagesModule,
    StripeModule,
    PromotionsModule,
    NotificationsModule,
    DealerDocumentsModule,
    TrackingModule,
    InventoryModule,
    OffersModule,
    SearchModule,
    RecentViewsModule,
    SupportModule,
    VouchesModule,
  ],
})
export class AppModule {}
