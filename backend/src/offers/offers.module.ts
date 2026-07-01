import { Module } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { MessagesModule } from '../messages/messages.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { S3Module } from '../s3/s3.module';
import { OffersController } from './offers.controller';
import { OffersService } from './offers.service';

@Module({
  imports: [MessagesModule, NotificationsModule, S3Module],
  controllers: [OffersController],
  providers: [OffersService, AuthGuard],
})
export class OffersModule {}
