import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { lt } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { S3Service } from '../s3/s3.service';
import { funnelDraftsTable } from '../database/schema';

// Cleans up drafts that never converted to an account. Drafts that DO convert
// are cleaned up immediately at consumption time (AuctionsService.create) —
// this sweep only ever sees the abandoned ones. Safe across concurrent
// instances: DELETE...RETURNING only returns what each instance actually
// deleted, so no double-processing.
@Injectable()
export class FunnelDraftSweepService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private s3: S3Service,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async sweep(): Promise<void> {
    const deleted = await this.db
      .delete(funnelDraftsTable)
      .where(lt(funnelDraftsTable.expiresAt, new Date()))
      .returning({ photos: funnelDraftsTable.photos });

    const photoUrls = deleted.flatMap((d) => d.photos);
    if (photoUrls.length > 0) {
      await this.s3.deleteObjects(photoUrls).catch((err) => {
        console.error('[FunnelDraftSweep] S3 cleanup failed:', err);
      });
    }
  }
}
