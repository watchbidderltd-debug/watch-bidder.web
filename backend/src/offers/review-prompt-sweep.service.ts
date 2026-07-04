import { Inject, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import { NotificationsService } from '../notifications/notifications.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { reviewPromptDedupeKey } from './review-prompt-dedupe';

type PromptRow = {
  deal_id: string;
  user_id: string;
  brand: string;
  model: string;
};

@Injectable()
export class ReviewPromptSweepService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private notifications: NotificationsService,
    private settings: PlatformSettingsService,
  ) {}

  // Nudge both parties of a concluded deal to review each other — once, a short
  // window after conclusion. A deal is "concluded" once completed/cancelled; the
  // delay is measured from deals.updated_at, which the terminal transition sets
  // and never moves again (both transitions are guarded on status='accepted').
  // The prompt is deliberately distinct from the instant deal_completed /
  // deal_cancelled notification. Runs on every backend: the NOT EXISTS anti-join
  // on notifications.dedupe_key — backed by its unique constraint — makes each
  // (deal, party) prompt fire exactly once across instances. A party who has
  // already reviewed or dismissed the deal is excluded.
  @Cron(CronExpression.EVERY_10_MINUTES)
  async sweep(): Promise<void> {
    const hours = await this.settings.getNumber('review_prompt_delay_hours', 1);

    const rows = await this.db.execute(
      sql`WITH concluded AS (
            SELECT d.id, d.owner_id, d.buyer_id, d.brand, d.model
            FROM deals d
            WHERE d.status IN ('completed', 'cancelled')
              AND d.updated_at < now() - (${hours} * interval '1 hour')
          ),
          parties AS (
            SELECT id AS deal_id, owner_id AS user_id, brand, model
            FROM concluded
            UNION ALL
            SELECT id AS deal_id, buyer_id AS user_id, brand, model
            FROM concluded
          )
          SELECT p.deal_id, p.user_id, p.brand, p.model
          FROM parties p
          WHERE NOT EXISTS (
                  SELECT 1 FROM reviews r
                  WHERE r.deal_id = p.deal_id AND r.reviewer_id = p.user_id
                )
            AND NOT EXISTS (
                  SELECT 1 FROM review_prompt_dismissals x
                  WHERE x.deal_id = p.deal_id AND x.user_id = p.user_id
                )
            AND NOT EXISTS (
                  SELECT 1 FROM notifications n
                  WHERE n.dedupe_key
                        = 'review_prompt:' || p.deal_id || ':' || p.user_id
                )`,
    );

    for (const row of rows.rows as PromptRow[]) {
      await this.safeNotify(row);
    }
  }

  private async safeNotify(row: PromptRow): Promise<void> {
    try {
      await this.notifications.createAndEmit(
        row.user_id,
        'review_prompt',
        `Leave a review for your deal on the ${row.brand} ${row.model}.`,
        { link: `/dealer/deals/${row.deal_id}`, dealId: row.deal_id },
        reviewPromptDedupeKey(row.deal_id, row.user_id),
      );
    } catch (err) {
      console.error(
        '[ReviewPromptSweep] notify failed:',
        row.deal_id,
        row.user_id,
        err,
      );
    }
  }
}
