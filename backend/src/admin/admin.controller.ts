import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { AdminGuard } from './admin.guard';
import { AdminUsersService } from './admin-users.service';
import { AdminTransactionsService } from './admin-transactions.service';
import { AdminDisputesService } from './admin-disputes.service';
import { AdminDealDisputesService } from './admin-deal-disputes.service';
import { AdminSettingsService } from './admin-settings.service';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminBidsService } from './admin-bids.service';
import { AdminMessagesService } from './admin-messages.service';
import { AdminActivityService } from './admin-activity.service';
import { AdminAuctionsService } from './admin-auctions.service';
import { AdminReviewContestsService } from './admin-review-contests.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly users: AdminUsersService,
    private readonly transactions: AdminTransactionsService,
    private readonly disputes: AdminDisputesService,
    private readonly dealDisputes: AdminDealDisputesService,
    private readonly settings: AdminSettingsService,
    private readonly dashboard: AdminDashboardService,
    private readonly bids: AdminBidsService,
    private readonly messages: AdminMessagesService,
    private readonly activity: AdminActivityService,
    private readonly auctions: AdminAuctionsService,
    private readonly reviewContests: AdminReviewContestsService,
  ) {}

  @Get('dashboard/metrics')
  getDashboardMetrics() {
    return this.dashboard.getMetrics();
  }

  @Get('dealers')
  listDealers(@Query('status') status?: string) {
    return this.users.listDealers(status);
  }

  @Get('dealers/:id')
  getDealer(@Param('id') id: string) {
    return this.users.getDealer(id);
  }

  @Get('dealers/:id/activity')
  getDealerActivity(@Param('id') id: string) {
    return this.activity.getDealerActivity(id);
  }

  @Post('dealers/:id/approve')
  approve(@Param('id') id: string) {
    return this.users.approve(id);
  }

  @Post('dealers/:id/reject')
  reject(@Param('id') id: string) {
    return this.users.reject(id);
  }

  @Post('dealers/:id/suspend')
  suspend(@Param('id') id: string) {
    return this.users.suspendDealer(id);
  }

  @Post('dealers/:id/unsuspend')
  unsuspend(@Param('id') id: string) {
    return this.users.unsuspendDealer(id);
  }

  @Patch('dealers/:id/free-access')
  setFreeAccess(
    @Param('id') id: string,
    @Body() body: { enabled: boolean; note?: string | null },
  ) {
    return this.users.setFreeAccess(id, body.enabled, body.note ?? null);
  }

  @Get('sellers')
  listSellers() {
    return this.users.listSellers();
  }

  @Get('sellers/:id')
  getSeller(@Param('id') id: string) {
    return this.users.getSellerById(id);
  }

  @Get('sellers/:id/activity')
  getSellerActivity(@Param('id') id: string) {
    return this.activity.getSellerActivity(id);
  }

  @Post('sellers/:id/suspend')
  suspendSeller(@Param('id') id: string) {
    return this.users.suspendSeller(id);
  }

  @Post('sellers/:id/unsuspend')
  unsuspendSeller(@Param('id') id: string) {
    return this.users.unsuspendSeller(id);
  }

  @Get('transactions')
  listTransactions(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('disputes') disputes?: string,
  ) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const rawLimit = parseInt(limit ?? '20', 10);
    const l = [20, 50, 100].includes(rawLimit) ? rawLimit : 20;
    return this.transactions.listTransactions(p, l, status, disputes);
  }

  @Get('transactions/:id')
  getTransaction(@Param('id') id: string) {
    return this.transactions.getTransaction(id);
  }

  @Post('transactions/:id/cancel')
  cancelTransaction(@Param('id') id: string, @Body() body: { note?: string }) {
    return this.transactions.cancelTransaction(
      id,
      body.note?.trim() || undefined,
    );
  }

  @Get('bids')
  listBids(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('dealer') dealer?: string,
    @Query('auctionId') auctionId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('outcome') outcome?: string,
    @Query('amountMin') amountMin?: string,
    @Query('amountMax') amountMax?: string,
    @Query('brand') brand?: string,
  ) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const rawLimit = parseInt(limit ?? '20', 10);
    const l = [20, 50, 100].includes(rawLimit) ? rawLimit : 20;
    return this.bids.listBids(p, l, {
      dealer,
      auctionId,
      dateFrom,
      dateTo,
      outcome,
      amountMin,
      amountMax,
      brand,
    });
  }

  @Get('bids/:id')
  getBid(@Param('id') id: string) {
    return this.bids.getBid(id);
  }

  @Get('auctions/:id')
  getAuction(@Param('id') id: string) {
    return this.auctions.getAuction(id);
  }

  @Get('disputes/claimants')
  listDisputeClaimants() {
    return this.disputes.listDisputeClaimants();
  }

  @Get('disputes')
  listDisputes(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('disputeType') disputeType?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('claimedBy') claimedBy?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: string,
  ) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const rawLimit = parseInt(limit ?? '20', 10);
    const l = [20, 50, 100].includes(rawLimit) ? rawLimit : 20;
    return this.disputes.listDisputes(p, l, {
      status,
      disputeType,
      dateFrom,
      dateTo,
      claimedBy,
      sortBy,
      sortDir,
    });
  }

  @Get('disputes/:id')
  getDispute(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.disputes.getDispute(id, req.user.id);
  }

  @Post('disputes/:id/claim')
  claimDispute(
    @Param('id') id: string,
    @Body() body: { force?: boolean },
    @Req() req: { user: { id: string } },
  ) {
    return this.disputes.claimDispute(id, req.user.id, body.force ?? false);
  }

  @Post('disputes/:id/notes')
  addDisputeNote(
    @Param('id') id: string,
    @Body() body: { text: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.disputes.addDisputeNote(id, req.user.id, body.text);
  }

  @Post('disputes/:id/resolve')
  resolveDispute(
    @Param('id') id: string,
    @Body() body: { outcome: 'cancel' | 'complete' | 'resume'; note?: string },
    @Req() req: { user: { id: string } },
  ) {
    if (!['cancel', 'complete', 'resume'].includes(body.outcome)) {
      throw new BadRequestException('Invalid resolution outcome');
    }
    return this.disputes.resolveDispute(
      id,
      req.user.id,
      body.outcome,
      body.note?.trim() || undefined,
    );
  }

  // ─── Deal disputes (direct dealer offers) ──────────────────────────────────

  @Get('deal-disputes')
  listDealDisputes(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('claimedBy') claimedBy?: string,
  ) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const rawLimit = parseInt(limit ?? '20', 10);
    const l = [20, 50, 100].includes(rawLimit) ? rawLimit : 20;
    return this.dealDisputes.listDisputes(p, l, { status, claimedBy });
  }

  @Get('deal-disputes/:id')
  getDealDispute(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.dealDisputes.getDispute(id, req.user.id);
  }

  @Post('deal-disputes/:id/claim')
  claimDealDispute(
    @Param('id') id: string,
    @Body() body: { force?: boolean },
    @Req() req: { user: { id: string } },
  ) {
    return this.dealDisputes.claimDispute(id, req.user.id, body.force ?? false);
  }

  @Post('deal-disputes/:id/notes')
  addDealDisputeNote(
    @Param('id') id: string,
    @Body() body: { text: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.dealDisputes.addDisputeNote(id, req.user.id, body.text);
  }

  @Post('deal-disputes/:id/resolve')
  resolveDealDispute(
    @Param('id') id: string,
    @Body() body: { note?: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.dealDisputes.resolveDispute(
      id,
      req.user.id,
      body.note?.trim() || undefined,
    );
  }

  // ─── Review contests (reputation moderation queue) ─────────────────────────

  @Get('review-contests')
  listReviewContests(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('claimedBy') claimedBy?: string,
  ) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const rawLimit = parseInt(limit ?? '20', 10);
    const l = [20, 50, 100].includes(rawLimit) ? rawLimit : 20;
    return this.reviewContests.listContests(p, l, { status, claimedBy });
  }

  @Get('review-contests/:id')
  getReviewContest(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.reviewContests.getContest(id, req.user.id);
  }

  @Post('review-contests/:id/claim')
  claimReviewContest(
    @Param('id') id: string,
    @Body() body: { force?: boolean },
    @Req() req: { user: { id: string } },
  ) {
    return this.reviewContests.claimContest(
      id,
      req.user.id,
      body.force ?? false,
    );
  }

  @Post('review-contests/:id/notes')
  addReviewContestNote(
    @Param('id') id: string,
    @Body() body: { text: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.reviewContests.addContestNote(id, req.user.id, body.text);
  }

  @Post('review-contests/:id/resolve')
  resolveReviewContest(
    @Param('id') id: string,
    @Body() body: { outcome?: string; note?: string },
    @Req() req: { user: { id: string } },
  ) {
    if (body.outcome !== 'upheld' && body.outcome !== 'removed') {
      throw new BadRequestException('outcome must be upheld or removed');
    }
    return this.reviewContests.resolveContest(
      id,
      req.user.id,
      body.outcome,
      body.note?.trim() || undefined,
    );
  }

  @Get('transactions/:id/conversation')
  getTransactionConversation(@Param('id') id: string) {
    return this.transactions.getTransactionConversation(id);
  }

  @Get('conversations')
  listConversations(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const rawLimit = parseInt(limit ?? '20', 10);
    const l = [20, 50, 100].includes(rawLimit) ? rawLimit : 20;
    return this.messages.listConversations(p, l, search);
  }

  @Get('conversations/:id')
  getConversation(@Param('id') id: string) {
    return this.messages.getConversation(id);
  }

  @Get('settings/schema')
  getSettingsSchema() {
    return this.settings.getSettingsSchema();
  }

  @Get('settings')
  getSettings() {
    return this.settings.getSettings();
  }

  @Patch('settings/:key')
  setSetting(@Param('key') key: string, @Body() body: { value: string }) {
    return this.settings.setSetting(key, body.value);
  }
}
