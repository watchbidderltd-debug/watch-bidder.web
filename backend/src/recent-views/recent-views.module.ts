import { Module } from '@nestjs/common';
import { RecentViewsController } from './recent-views.controller';
import { RecentViewsService } from './recent-views.service';

@Module({
  controllers: [RecentViewsController],
  providers: [RecentViewsService],
})
export class RecentViewsModule {}
