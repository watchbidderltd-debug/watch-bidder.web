import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { DRIZZLE_TOKEN } from '../database/database.module';
import type { DrizzleDB } from '../database/database.module';
import {
  dealerApplicationsTable,
  dealerVouchesTable,
  dealsTable,
  reviewsTable,
  userTable,
} from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import {
  computeEstablished,
  VOUCH_DEFAULTS,
  type StandingCounts,
} from '../users/vouch-standing';

// Business name if the dealer set one, else the account name — the same display
// rule getPublicDealerProfile uses, so a dealer reads identically everywhere.
const displayName = sql<string>`coalesce(nullif(${dealerApplicationsTable.businessName}, ''), ${userTable.name})`;

// The runtime-tunable vouch knobs, resolved from platform_settings (admin UI)
// with the pure-logic defaults as fallback.
interface VouchConfig {
  minCompleted: number;
  minReliabilityPercent: number;
  ownFlagActiveMonths: number;
  strikeActiveMonths: number;
  maxActiveStrikes: number;
  maxLiveVouches: number;
}

// Per-dealer standing, everything a caller needs to render the badge + track
// record. Derived live; nothing here is stored.
export interface VouchStanding {
  established: boolean;
  liveVouches: number; // currently-live vouches this dealer holds (the "Vouched N")
  lifetimeStrikes: number; // covered backouts ever (the "· K backed out")
  activeStrikes: number; // strikes inside the window — what the badge gate uses
}

export interface VouchedByDealer {
  dealerId: string;
  dealerName: string;
}

// The display-relevant, admin-tunable thresholds, surfaced to the UI so
// explanatory copy shows the real numbers instead of hard-coded ones that drift
// when an admin retunes them.
export interface VouchThresholdsView {
  minCompletedDeals: number;
  minReliabilityPercent: number;
  ownFlagActiveMonths: number;
  maxLiveVouches: number;
  strikeActiveMonths: number;
  maxActiveStrikes: number;
}

// The vouch fields the public dealer profile carries.
export interface ProfileVouchInfo {
  established: boolean;
  vouchTrackRecord: { vouched: number; backedOut: number };
  vouchedBy: VouchedByDealer[];
  viewerCanVouch: boolean;
  viewerHasVouched: boolean;
  vouchThresholds: VouchThresholdsView;
}

@Injectable()
export class VouchesService {
  constructor(
    @Inject(DRIZZLE_TOKEN) private db: DrizzleDB,
    private readonly settings: PlatformSettingsService,
    private readonly notifications: NotificationsService,
  ) {}

  private async loadConfig(): Promise<VouchConfig> {
    const [
      minCompleted,
      minReliabilityPercent,
      ownFlagActiveMonths,
      strikeActiveMonths,
      maxActiveStrikes,
      maxLiveVouches,
    ] = await Promise.all([
      this.settings.getNumber(
        'vouch_min_completed_deals',
        VOUCH_DEFAULTS.minCompleted,
      ),
      this.settings.getNumber(
        'vouch_min_reliability_percent',
        VOUCH_DEFAULTS.minReliabilityPercent,
      ),
      this.settings.getNumber(
        'vouch_own_flag_active_months',
        VOUCH_DEFAULTS.ownFlagActiveMonths,
      ),
      this.settings.getNumber(
        'vouch_strike_active_months',
        VOUCH_DEFAULTS.strikeActiveMonths,
      ),
      this.settings.getNumber(
        'vouch_max_active_strikes',
        VOUCH_DEFAULTS.maxActiveStrikes,
      ),
      this.settings.getNumber(
        'vouch_max_live_vouches',
        VOUCH_DEFAULTS.maxLiveVouches,
      ),
    ]);
    return {
      minCompleted,
      minReliabilityPercent,
      ownFlagActiveMonths,
      strikeActiveMonths,
      maxActiveStrikes,
      maxLiveVouches,
    };
  }

  // Standing for a batch of dealers. Grouped queries — completed-deal counts,
  // received-review counts, strike counts, live-vouch counts — assembled per
  // dealer, so a profile render costs a fixed number of round-trips regardless
  // of history size. Dealers absent from a query simply default to zero there.
  async standingFor(
    dealerIds: string[],
    config?: VouchConfig,
  ): Promise<Map<string, VouchStanding>> {
    const result = new Map<string, VouchStanding>();
    if (dealerIds.length === 0) return result;
    const cfg = config ?? (await this.loadConfig());

    // 1. Completed deals — the volume gate. Counts the same `deals` rows the
    // profile shows as "N deals completed" (a dealer is owner or buyer), NOT the
    // count of 'completed' reviews, which can be smaller. Two grouped queries
    // (owner side, buyer side) summed per dealer, since a dealer's completed
    // deals split across the two columns.
    const ownerDealRows = await this.db
      .select({
        dealerId: dealsTable.ownerId,
        count: sql<number>`count(*)::int`,
      })
      .from(dealsTable)
      .where(
        and(
          eq(dealsTable.status, 'completed'),
          inArray(dealsTable.ownerId, dealerIds),
        ),
      )
      .groupBy(dealsTable.ownerId);
    const buyerDealRows = await this.db
      .select({
        dealerId: dealsTable.buyerId,
        count: sql<number>`count(*)::int`,
      })
      .from(dealsTable)
      .where(
        and(
          eq(dealsTable.status, 'completed'),
          inArray(dealsTable.buyerId, dealerIds),
        ),
      )
      .groupBy(dealsTable.buyerId);

    // 2. Own conduct from reviews: 'completed' reviews (reliability numerator),
    // lifetime backouts, and recent (active) backout flags. Overturned reviews
    // (removedAt) never count — same rule as the public reliability score.
    const reviewRows = await this.db
      .select({
        subjectId: reviewsTable.subjectId,
        completedReviews: sql<number>`count(*) filter (where ${reviewsTable.outcome} = 'completed' and ${reviewsTable.removedAt} is null)::int`,
        ownBackouts: sql<number>`count(*) filter (where ${reviewsTable.outcome} = 'backed_out' and ${reviewsTable.removedAt} is null)::int`,
        activeOwnFlags: sql<number>`count(*) filter (where ${reviewsTable.outcome} = 'backed_out' and ${reviewsTable.removedAt} is null and ${reviewsTable.createdAt} > now() - make_interval(months => ${cfg.ownFlagActiveMonths}))::int`,
      })
      .from(reviewsTable)
      .where(inArray(reviewsTable.subjectId, dealerIds))
      .groupBy(reviewsTable.subjectId);

    // 2. Strikes: a vouchee this dealer vouched for got an upheld backout while
    // the vouch covered it (backout dated within [vouch.createdAt,
    // vouch.revokedAt)). Active strikes fall inside the strike window; lifetime
    // strikes are the permanent public track record.
    const strikeRows = await this.db
      .select({
        voucherId: dealerVouchesTable.voucherId,
        active: sql<number>`count(*) filter (where ${reviewsTable.createdAt} > now() - make_interval(months => ${cfg.strikeActiveMonths}))::int`,
        lifetime: sql<number>`count(*)::int`,
      })
      .from(dealerVouchesTable)
      .innerJoin(
        reviewsTable,
        and(
          eq(reviewsTable.subjectId, dealerVouchesTable.voucheeId),
          eq(reviewsTable.outcome, 'backed_out'),
          isNull(reviewsTable.removedAt),
          sql`${reviewsTable.createdAt} >= ${dealerVouchesTable.createdAt}`,
          sql`(${dealerVouchesTable.revokedAt} is null or ${dealerVouchesTable.revokedAt} > ${reviewsTable.createdAt})`,
        ),
      )
      .where(inArray(dealerVouchesTable.voucherId, dealerIds))
      .groupBy(dealerVouchesTable.voucherId);

    // 3. Live vouches held right now — the slot count and the "Vouched N".
    const liveRows = await this.db
      .select({
        voucherId: dealerVouchesTable.voucherId,
        live: sql<number>`count(*)::int`,
      })
      .from(dealerVouchesTable)
      .where(
        and(
          inArray(dealerVouchesTable.voucherId, dealerIds),
          isNull(dealerVouchesTable.revokedAt),
        ),
      )
      .groupBy(dealerVouchesTable.voucherId);

    const ownerDealsBy = new Map(
      ownerDealRows.map((r) => [r.dealerId, r.count]),
    );
    const buyerDealsBy = new Map(
      buyerDealRows.map((r) => [r.dealerId, r.count]),
    );
    const reviewsBy = new Map(reviewRows.map((r) => [r.subjectId, r]));
    const strikesBy = new Map(strikeRows.map((r) => [r.voucherId, r]));
    const liveBy = new Map(liveRows.map((r) => [r.voucherId, r.live]));

    for (const id of dealerIds) {
      const rev = reviewsBy.get(id);
      const strike = strikesBy.get(id);
      const counts: StandingCounts = {
        completedDeals:
          (ownerDealsBy.get(id) ?? 0) + (buyerDealsBy.get(id) ?? 0),
        completedReviews: rev?.completedReviews ?? 0,
        ownBackouts: rev?.ownBackouts ?? 0,
        activeOwnFlags: rev?.activeOwnFlags ?? 0,
        activeStrikes: strike?.active ?? 0,
      };
      result.set(id, {
        established: computeEstablished(counts, {
          minCompleted: cfg.minCompleted,
          minReliabilityPercent: cfg.minReliabilityPercent,
          maxActiveStrikes: cfg.maxActiveStrikes,
        }),
        liveVouches: liveBy.get(id) ?? 0,
        lifetimeStrikes: strike?.lifetime ?? 0,
        activeStrikes: strike?.active ?? 0,
      });
    }
    return result;
  }

  // Dealers currently vouching for `voucheeId` (live, non-suspended, non-deleted)
  // — powers the "Vouched by X" badges and the strike notification recipients.
  async getVouchedBy(voucheeId: string): Promise<VouchedByDealer[]> {
    return this.db
      .select({ dealerId: userTable.id, dealerName: displayName })
      .from(dealerVouchesTable)
      .innerJoin(userTable, eq(userTable.id, dealerVouchesTable.voucherId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(
        and(
          eq(dealerVouchesTable.voucheeId, voucheeId),
          isNull(dealerVouchesTable.revokedAt),
          isNull(userTable.suspendedAt),
          isNull(userTable.deletedAt),
        ),
      )
      .orderBy(desc(dealerVouchesTable.createdAt));
  }

  // The subset of config surfaced to the UI for explanatory copy.
  private displayThresholds(cfg: VouchConfig): VouchThresholdsView {
    return {
      minCompletedDeals: cfg.minCompleted,
      minReliabilityPercent: cfg.minReliabilityPercent,
      ownFlagActiveMonths: cfg.ownFlagActiveMonths,
      maxLiveVouches: cfg.maxLiveVouches,
      strikeActiveMonths: cfg.strikeActiveMonths,
      maxActiveStrikes: cfg.maxActiveStrikes,
    };
  }

  private async hasLiveVouch(
    voucherId: string,
    voucheeId: string,
  ): Promise<boolean> {
    const [row] = await this.db
      .select({ id: dealerVouchesTable.id })
      .from(dealerVouchesTable)
      .where(
        and(
          eq(dealerVouchesTable.voucherId, voucherId),
          eq(dealerVouchesTable.voucheeId, voucheeId),
          isNull(dealerVouchesTable.revokedAt),
        ),
      )
      .limit(1);
    return !!row;
  }

  // The vouch fields for a public profile view. `viewerRole` comes from the
  // caller (Better-Auth-managed column read in getPublicDealerProfile); a
  // non-dealer viewer can never vouch. Batched into one standingFor call so the
  // target badge and the viewer's eligibility share the round-trips.
  async profileVouchInfo(
    viewerId: string,
    viewerRole: string | null,
    targetId: string,
  ): Promise<ProfileVouchInfo> {
    const cfg = await this.loadConfig();
    const ids = viewerId === targetId ? [targetId] : [targetId, viewerId];
    const standings = await this.standingFor(ids, cfg);
    const target = standings.get(targetId);
    const viewer = standings.get(viewerId);
    const vouchedBy = await this.getVouchedBy(targetId);

    const viewerHasVouched =
      viewerId !== targetId && (await this.hasLiveVouch(viewerId, targetId));
    const viewerCanVouch =
      viewerRole === 'dealer' &&
      viewerId !== targetId &&
      !!viewer?.established &&
      !viewerHasVouched &&
      (viewer?.liveVouches ?? 0) < cfg.maxLiveVouches;

    return {
      established: target?.established ?? false,
      vouchTrackRecord: {
        vouched: target?.liveVouches ?? 0,
        backedOut: target?.lifetimeStrikes ?? 0,
      },
      vouchedBy,
      viewerCanVouch,
      viewerHasVouched,
      vouchThresholds: this.displayThresholds(cfg),
    };
  }

  private async isApprovedActiveDealer(userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: userTable.id })
      .from(userTable)
      .innerJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(
        and(
          eq(userTable.id, userId),
          isNull(userTable.suspendedAt),
          isNull(userTable.deletedAt),
        ),
      )
      .limit(1);
    return !!row;
  }

  // Give a vouch. The voucher must clear the Established bar (recomputed here —
  // never trust the client), the target must be a live dealer, and the two DB
  // guards do the real enforcement so two backends cannot race past them: the
  // guarded INSERT..SELECT caps live vouches at the slot limit, and the partial
  // unique index rejects a duplicate live vouch. onConflictDoNothing collapses
  // that race into "no row inserted", which we then diagnose for a clear error.
  async createVouch(voucherId: string, voucheeId: string): Promise<void> {
    if (voucherId === voucheeId) {
      throw new BadRequestException('You cannot vouch for yourself');
    }

    const cfg = await this.loadConfig();
    const standing = (await this.standingFor([voucherId], cfg)).get(voucherId);
    if (!standing?.established) {
      throw new ForbiddenException(
        'Only Established dealers can vouch for others',
      );
    }

    if (!(await this.isApprovedActiveDealer(voucheeId))) {
      throw new NotFoundException('Dealer not found');
    }

    const inserted = await this.db.execute(sql`
      insert into dealer_vouches (voucher_id, vouchee_id)
      select ${voucherId}, ${voucheeId}
      where (
        select count(*) from dealer_vouches
        where voucher_id = ${voucherId} and revoked_at is null
      ) < ${cfg.maxLiveVouches}
      on conflict do nothing
      returning id
    `);

    if (inserted.rows.length === 0) {
      // Either guard could have tripped — report the specific reason.
      if (await this.hasLiveVouch(voucherId, voucheeId)) {
        throw new BadRequestException('You already vouch for this dealer');
      }
      throw new BadRequestException(
        `You have reached your limit of ${cfg.maxLiveVouches} live vouches`,
      );
    }

    const [voucher] = await this.db
      .select({ name: displayName })
      .from(userTable)
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(eq(userTable.id, voucherId))
      .limit(1);

    await this.notifications.createAndEmit(
      voucheeId,
      'vouch_received',
      `${voucher?.name ?? 'A dealer'} has vouched for you.`,
      { link: `/dealer/directory/${voucherId}` },
    );
  }

  // Revoke a live vouch. Only sets revoked_at, so any strike already covered by
  // the live window stands (a dealer cannot dodge a hit by revoking after the
  // vouchee has already backed out).
  async revokeVouch(voucherId: string, voucheeId: string): Promise<void> {
    const revoked = await this.db
      .update(dealerVouchesTable)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(dealerVouchesTable.voucherId, voucherId),
          eq(dealerVouchesTable.voucheeId, voucheeId),
          isNull(dealerVouchesTable.revokedAt),
        ),
      )
      .returning({ id: dealerVouchesTable.id });

    if (revoked.length === 0) {
      throw new NotFoundException('No live vouch to revoke');
    }
  }

  // The voucher's management view: every vouch they have given (live first, then
  // revoked), each flagged if it carries a covered backout, plus slot usage and
  // the voucher's own standing (Established? how many active strikes?).
  async listGivenVouches(voucherId: string) {
    const cfg = await this.loadConfig();
    const standing = (await this.standingFor([voucherId], cfg)).get(voucherId);
    const rows = await this.db
      .select({
        id: dealerVouchesTable.id,
        voucheeId: dealerVouchesTable.voucheeId,
        voucheeName: displayName,
        createdAt: dealerVouchesTable.createdAt,
        revokedAt: dealerVouchesTable.revokedAt,
        backedOut: sql<boolean>`exists (
          select 1 from ${reviewsTable} r
          where r.subject_id = ${dealerVouchesTable.voucheeId}
            and r.outcome = 'backed_out' and r.removed_at is null
            and r.created_at >= ${dealerVouchesTable.createdAt}
            and (${dealerVouchesTable.revokedAt} is null or ${dealerVouchesTable.revokedAt} > r.created_at)
        )`,
      })
      .from(dealerVouchesTable)
      .innerJoin(userTable, eq(userTable.id, dealerVouchesTable.voucheeId))
      .leftJoin(
        dealerApplicationsTable,
        and(
          eq(dealerApplicationsTable.userId, userTable.id),
          eq(dealerApplicationsTable.status, 'approved'),
        ),
      )
      .where(eq(dealerVouchesTable.voucherId, voucherId))
      .orderBy(
        sql`${dealerVouchesTable.revokedAt} is null desc`,
        desc(dealerVouchesTable.createdAt),
      );

    const vouches = rows.map((r) => ({
      id: r.id,
      voucheeId: r.voucheeId,
      voucheeName: r.voucheeName,
      createdAt: r.createdAt,
      status: r.revokedAt ? 'revoked' : 'live',
      backedOut: r.backedOut,
    }));

    return {
      slotsUsed: vouches.filter((v) => v.status === 'live').length,
      slotsMax: cfg.maxLiveVouches,
      // The voucher's own live standing, so the page can show whether they can
      // still vouch and how close active strikes are to the limit.
      established: standing?.established ?? false,
      activeStrikes: standing?.activeStrikes ?? 0,
      vouches,
      // Surfaced so the "How vouching works" copy always reflects the live
      // admin-tunable values rather than hard-coded numbers that could drift.
      thresholds: this.displayThresholds(cfg),
    };
  }
}
