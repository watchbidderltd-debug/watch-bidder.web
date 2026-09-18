import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { S3Module } from '../s3/s3.module';
import { FunnelDraftsController } from './funnel-drafts.controller';
import { FunnelDraftsService } from './funnel-drafts.service';
import { FunnelDraftSweepService } from './funnel-draft-sweep.service';

@Module({
  imports: [
    S3Module,
    // Scoped to this module only — guards the public draft-creation
    // endpoint's S3/DB spend, not applied anywhere else in the app.
    ThrottlerModule.forRoot([
      { name: 'funnel-drafts', ttl: 60 * 60 * 1000, limit: 10 },
    ]),
  ],
  controllers: [FunnelDraftsController],
  providers: [FunnelDraftsService, FunnelDraftSweepService],
})
export class FunnelDraftsModule {}
