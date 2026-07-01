import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { DealerDirectoryController } from './dealer-directory.controller';
import { UsersService } from './users.service';
import { DatabaseModule } from '../database/database.module';
import { S3Module } from '../s3/s3.module';
import { StripeModule } from '../stripe/stripe.module';

@Module({
  imports: [DatabaseModule, S3Module, StripeModule],
  controllers: [UsersController, DealerDirectoryController],
  providers: [UsersService],
})
export class UsersModule {}
