import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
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
