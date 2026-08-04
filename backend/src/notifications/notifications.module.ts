import { Module } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { MessagesGatewayModule } from '../messages/messages-gateway.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  // Only the gateway is needed here, not the messaging domain. Importing
  // MessagesModule would cycle, since MessagesModule now imports this one.
  imports: [MessagesGatewayModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, AuthGuard],
  exports: [NotificationsService],
})
export class NotificationsModule {}
