import { Module } from '@nestjs/common';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';
import { MessagesGateway } from './messages.gateway';
import { AuthGuard } from '../auth/auth.guard';

@Module({
  controllers: [MessagesController],
  providers: [MessagesService, MessagesGateway, AuthGuard],
  exports: [MessagesService, MessagesGateway],
})
export class MessagesModule {}
