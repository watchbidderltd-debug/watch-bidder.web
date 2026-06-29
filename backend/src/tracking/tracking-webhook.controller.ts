import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  NotFoundException,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { TrackingService } from './tracking.service';

// No AuthGuard — the provider authenticates via the HMAC signature header,
// verified against the raw body inside TrackingService. Mirrors the Stripe
// webhook controller.
@Controller('tracking')
export class TrackingWebhookController {
  constructor(private trackingService: TrackingService) {}

  @Post('webhook')
  @HttpCode(200)
  async handleWebhook(@Req() req: RawBodyRequest<Request>) {
    await this.trackingService.handleWebhook(req.rawBody!, req.headers);
    return { received: true };
  }

  // Dev-only: force a transaction to "delivered" to demo the flow past shipping.
  // Blocked in production (the backend doesn't set NODE_ENV in dev, so we gate
  // on an explicit 'production' rather than requiring 'development').
  @Post('dev/mark-delivered')
  @HttpCode(200)
  async devMarkDelivered(@Body() body: { transactionId?: string }) {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException();
    }
    if (!body?.transactionId) {
      throw new BadRequestException('transactionId is required');
    }
    await this.trackingService.devMarkDelivered(body.transactionId);
    return { ok: true };
  }
}
