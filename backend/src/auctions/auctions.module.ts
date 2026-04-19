import { Module } from '@nestjs/common';
import { AuctionsController } from './auctions.controller';
import { DealerController } from './dealer.controller';
import { AuctionsService } from './auctions.service';
import { AuthGuard } from '../auth/auth.guard';
import { S3Module } from '../s3/s3.module';
import { PostcodesModule } from '../postcodes/postcodes.module';

@Module({
  imports: [S3Module, PostcodesModule],
  controllers: [AuctionsController, DealerController],
  providers: [AuctionsService, AuthGuard],
})
export class AuctionsModule {}
