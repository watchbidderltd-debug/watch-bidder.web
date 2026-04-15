import { Module } from '@nestjs/common';
import { AuctionsController } from './auctions.controller';
import { AuctionsService } from './auctions.service';
import { AuthGuard } from '../auth/auth.guard';
import { S3Module } from '../s3/s3.module';

@Module({
  imports: [S3Module],
  controllers: [AuctionsController],
  providers: [AuctionsService, AuthGuard],
})
export class AuctionsModule {}
