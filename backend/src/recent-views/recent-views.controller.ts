import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { DealerGuard } from '../auth/dealer.guard';
import { RecentViewsService } from './recent-views.service';

@Controller('dealer/recent-views')
@UseGuards(DealerGuard)
export class RecentViewsController {
  constructor(private readonly recentViews: RecentViewsService) {}

  @Get()
  getRecentViews(@Req() req: { user: { id: string } }) {
    return this.recentViews.getRecentViews(req.user.id);
  }

  @Post()
  recordView(
    @Body() body: { itemType?: string; itemId?: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.recentViews.recordView(
      req.user.id,
      body.itemType ?? '',
      body.itemId ?? '',
    );
  }
}
