import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { MessagesService } from './messages.service';
import { MessagesGateway } from './messages.gateway';

@Controller('messages')
@UseGuards(AuthGuard)
export class MessagesController {
  constructor(
    private readonly messagesService: MessagesService,
    private readonly messagesGateway: MessagesGateway,
  ) {}

  @Post('conversations/ensure')
  ensureConversation(
    @Req() req: { user: { id: string } },
    @Body() body: { otherUserId?: string },
  ) {
    return this.messagesService.ensureConversation(
      req.user.id,
      body.otherUserId ?? '',
    );
  }

  @Get('conversations')
  listConversations(@Req() req: { user: { id: string } }) {
    return this.messagesService.listConversations(req.user.id);
  }

  @Get('conversations/:id/messages')
  listMessages(@Req() req: { user: { id: string } }, @Param('id') id: string) {
    return this.messagesService.listMessages(id, req.user.id);
  }

  @Patch('conversations/:id/read')
  async markConversationRead(
    @Req() req: { user: { id: string } },
    @Param('id') id: string,
  ) {
    const result = await this.messagesService.markConversationRead(
      id,
      req.user.id,
    );
    this.messagesGateway.emitConversationRead([req.user.id], {
      conversationId: id,
      userId: req.user.id,
    });
    return result;
  }

  @Get('unread-count')
  unreadCount(@Req() req: { user: { id: string } }) {
    return this.messagesService.unreadCount(req.user.id);
  }

  @Post()
  async sendMessage(
    @Req() req: { user: { id: string } },
    @Body()
    body: {
      conversationId?: string;
      text?: string;
      type?: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    const message = await this.messagesService.sendMessage(req.user.id, {
      conversationId: body.conversationId ?? '',
      text: body.text ?? '',
      type: body.type,
      metadata: body.metadata,
    });

    this.messagesGateway.emitMessageCreated(
      [message.senderId, message.receiverId],
      {
        message,
      },
    );

    return message;
  }
}
