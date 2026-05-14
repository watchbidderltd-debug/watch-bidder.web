import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { AuthGuard } from '../auth/auth.guard';
import { PromotionsService } from './promotions.service';

@Controller('admin/promotions')
@UseGuards(AdminGuard)
export class AdminPromotionsController {
  constructor(private readonly promotions: PromotionsService) {}

  @Get()
  listPromos() {
    return this.promotions.listPromos();
  }

  @Post()
  createPromo(
    @Body()
    body: {
      name: string;
      discountPercent: number;
      windowStart: string;
      windowEnd: string;
      notificationMessage: string;
      emailEnabled: boolean;
    },
  ) {
    return this.promotions.createPromo({
      name: body.name,
      discountPercent: body.discountPercent,
      windowStart: new Date(body.windowStart),
      windowEnd: new Date(body.windowEnd),
      notificationMessage: body.notificationMessage,
      emailEnabled: body.emailEnabled,
    });
  }

  @Patch(':id')
  updatePromo(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      discountPercent?: number;
      windowStart?: string;
      windowEnd?: string;
      notificationMessage?: string;
      emailEnabled?: boolean;
    },
  ) {
    return this.promotions.updatePromo(id, {
      name: body.name,
      discountPercent: body.discountPercent,
      windowStart: body.windowStart ? new Date(body.windowStart) : undefined,
      windowEnd: body.windowEnd ? new Date(body.windowEnd) : undefined,
      notificationMessage: body.notificationMessage,
      emailEnabled: body.emailEnabled,
    });
  }

  @Delete(':id')
  deletePromo(@Param('id') id: string) {
    return this.promotions.deletePromo(id);
  }
}

@Controller('dealer/notifications')
@UseGuards(AuthGuard)
export class DealerNotificationsController {
  constructor(private readonly promotions: PromotionsService) {}

  @Get()
  getNotifications(@Req() req: { user: { id: string } }) {
    return this.promotions.getDealerNotifications(req.user.id);
  }

  @Patch('read-all')
  markAllRead(@Req() req: { user: { id: string } }) {
    return this.promotions.markAllNotificationsRead(req.user.id);
  }

  @Patch(':id/read')
  markRead(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.promotions.markNotificationRead(id, req.user.id);
  }

  @Get('unread-count')
  async unreadCount(@Req() req: { user: { id: string } }) {
    const count = await this.promotions.unreadNotificationCount(req.user.id);
    return { count };
  }
}
