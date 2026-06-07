import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  getNotifications(@Req() req: { user: { id: string } }) {
    return this.notifications.getNotifications(req.user.id);
  }

  @Get('preferences')
  getPreferences(@Req() req: { user: { id: string } }) {
    return this.notifications.getPreferences(req.user.id);
  }

  @Patch('preferences')
  async setPreference(
    @Req() req: { user: { id: string } },
    @Body() body: { category: string; channel: string; enabled: boolean },
  ) {
    await this.notifications.setPreference(
      req.user.id,
      body.category,
      body.channel,
      body.enabled,
    );
    return { ok: true };
  }

  @Get('unread-count')
  async unreadCount(@Req() req: { user: { id: string } }) {
    const count = await this.notifications.unreadCount(req.user.id);
    return { count };
  }

  @Patch('read-all')
  markAllRead(@Req() req: { user: { id: string } }) {
    return this.notifications.markAllRead(req.user.id);
  }

  @Patch(':id/read')
  markRead(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.notifications.markRead(id, req.user.id);
  }
}
