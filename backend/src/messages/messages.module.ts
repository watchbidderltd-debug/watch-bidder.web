import { Module } from '@nestjs/common';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { MessagesGatewayModule } from './messages-gateway.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuthGuard } from '../auth/auth.guard';

@Module({
  // The gateway lives in its own module so notifications can reach it without
  // importing this one back — see messages-gateway.module.ts. Re-exported here
  // so existing importers (OffersModule) still resolve MessagesGateway from
  // MessagesModule.
  imports: [MessagesGatewayModule, NotificationsModule],
  controllers: [MessagesController],
  providers: [MessagesService, AuthGuard],
  exports: [MessagesService, MessagesGatewayModule],
})
export class MessagesModule {}
