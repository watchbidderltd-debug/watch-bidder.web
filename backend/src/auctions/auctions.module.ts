import { Module } from '@nestjs/common';
import { AuctionsController } from './auctions.controller';
import { DealerController } from './dealer.controller';
import { AuctionsService } from './auctions.service';
import { AuthGuard } from '../auth/auth.guard';
import { S3Module } from '../s3/s3.module';
import { PostcodesModule } from '../postcodes/postcodes.module';
import { StripeModule } from '../stripe/stripe.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';

@Module({
  imports: [S3Module, PostcodesModule, StripeModule, PlatformSettingsModule],
  controllers: [AuctionsController, DealerController],
  providers: [AuctionsService, AuthGuard],
})
export class AuctionsModule {}
