import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { PromotionsService } from './promotions.service';

@Controller('admin/promotions')
@UseGuards(AdminGuard)
export class AdminPromotionsController {
  constructor(private readonly promotions: PromotionsService) {}

  @Get()
  listPromos() {
    return this.promotions.listPromos();
  }

  @Post()
  createPromo(
    @Body()
    body: {
      name: string;
      discountPercent: number;
      windowStart: string;
      windowEnd: string;
      notificationMessage: string;
      emailEnabled: boolean;
    },
  ) {
    return this.promotions.createPromo({
      name: body.name,
      discountPercent: body.discountPercent,
      windowStart: new Date(body.windowStart),
      windowEnd: new Date(body.windowEnd),
      notificationMessage: body.notificationMessage,
      emailEnabled: body.emailEnabled,
    });
  }

  @Patch(':id')
  updatePromo(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      discountPercent?: number;
      windowStart?: string;
      windowEnd?: string;
      notificationMessage?: string;
      emailEnabled?: boolean;
    },
  ) {
    return this.promotions.updatePromo(id, {
      name: body.name,
      discountPercent: body.discountPercent,
      windowStart: body.windowStart ? new Date(body.windowStart) : undefined,
      windowEnd: body.windowEnd ? new Date(body.windowEnd) : undefined,
      notificationMessage: body.notificationMessage,
      emailEnabled: body.emailEnabled,
    });
  }

  @Delete(':id')
  deletePromo(@Param('id') id: string) {
    return this.promotions.deletePromo(id);
  }
}

