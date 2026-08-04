import { Module } from '@nestjs/common';
import { MessagesGateway } from './messages.gateway';

/**
 * The socket.io gateway on its own, separate from the messaging domain.
 *
 * NotificationsService pushes `notification.count` through this gateway, and
 * MessagesService now raises notifications when a message arrives. Left in one
 * module those two facts form a cycle (messages → notifications → messages).
 * The gateway is transport, not domain, so it lives here and both sides import
 * it instead of each other.
 *
 * MessagesModule re-exports this module, so anything already resolving
 * MessagesGateway through MessagesModule keeps working unchanged.
 */
@Module({
  providers: [MessagesGateway],
  exports: [MessagesGateway],
})
export class MessagesGatewayModule {}
