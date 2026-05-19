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
} from '@nestjs/common';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dealers')
  listDealers(@Query('status') status?: string) {
    return this.adminService.listDealers(status);
  }

  @Get('dealers/:id')
  getDealer(@Param('id') id: string) {
    return this.adminService.getDealer(id);
  }

  @Post('dealers/:id/approve')
  approve(@Param('id') id: string) {
    return this.adminService.approve(id);
  }

  @Post('dealers/:id/reject')
  reject(@Param('id') id: string) {
    return this.adminService.reject(id);
  }

  @Post('dealers/:id/suspend')
  suspend(@Param('id') id: string) {
    return this.adminService.suspendDealer(id);
  }

  @Post('dealers/:id/unsuspend')
  unsuspend(@Param('id') id: string) {
    return this.adminService.unsuspendDealer(id);
  }

  @Patch('dealers/:id/free-access')
  setFreeAccess(
    @Param('id') id: string,
    @Body() body: { enabled: boolean; note?: string | null },
  ) {
    return this.adminService.setFreeAccess(id, body.enabled, body.note ?? null);
  }

  @Get('sellers')
  listSellers() {
    return this.adminService.listSellers();
  }

  @Get('sellers/:id')
  getSeller(@Param('id') id: string) {
    return this.adminService.getSellerById(id);
  }

  @Post('sellers/:id/suspend')
  suspendSeller(@Param('id') id: string) {
    return this.adminService.suspendSeller(id);
  }

  @Post('sellers/:id/unsuspend')
  unsuspendSeller(@Param('id') id: string) {
    return this.adminService.unsuspendSeller(id);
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
    return this.adminService.listTransactions(p, l, status, disputes);
  }

  @Get('transactions/:id')
  getTransaction(@Param('id') id: string) {
    return this.adminService.getTransaction(id);
  }

  @Post('transactions/:id/cancel')
  cancelTransaction(
    @Param('id') id: string,
    @Body() body: { note?: string },
  ) {
    return this.adminService.cancelTransaction(
      id,
      body.note?.trim() || undefined,
    );
  }

  @Get('disputes/claimants')
  listDisputeClaimants() {
    return this.adminService.listDisputeClaimants();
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
    return this.adminService.listDisputes(p, l, {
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
  getDispute(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.adminService.getDispute(id, req.user.id);
  }

  @Post('disputes/:id/claim')
  claimDispute(
    @Param('id') id: string,
    @Body() body: { force?: boolean },
    @Req() req: { user: { id: string } },
  ) {
    return this.adminService.claimDispute(id, req.user.id, body.force ?? false);
  }

  @Post('disputes/:id/notes')
  addDisputeNote(
    @Param('id') id: string,
    @Body() body: { text: string },
    @Req() req: { user: { id: string } },
  ) {
    return this.adminService.addDisputeNote(id, req.user.id, body.text);
  }

  @Get('transactions/:id/conversation')
  getTransactionConversation(@Param('id') id: string) {
    return this.adminService.getTransactionConversation(id);
  }

  @Get('settings/schema')
  getSettingsSchema() {
    return this.adminService.getSettingsSchema();
  }

  @Get('settings')
  getSettings() {
    return this.adminService.getSettings();
  }

  @Patch('settings/:key')
  setSetting(
    @Param('key') key: string,
    @Body() body: { value: string },
  ) {
    return this.adminService.setSetting(key, body.value);
  }
}
