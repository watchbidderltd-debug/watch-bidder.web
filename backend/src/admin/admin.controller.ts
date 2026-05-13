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

  @Patch('dealers/:id/free-access')
  setFreeAccess(
    @Param('id') id: string,
    @Body() body: { enabled: boolean; note?: string | null },
  ) {
    return this.adminService.setFreeAccess(id, body.enabled, body.note ?? null);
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
