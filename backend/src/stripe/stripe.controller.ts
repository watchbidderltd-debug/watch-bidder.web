import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { StripeService } from './stripe.service';

@Controller('stripe')
@UseGuards(AuthGuard)
export class StripeController {
  constructor(private stripeService: StripeService) {}

  @Get('card')
  async getCard(@Req() req: { user: { id: string } }) {
    const card = await this.stripeService.getSellerCard(req.user.id);
    return { card };
  }

  @Post('setup-intent')
  async createSetupIntent(@Req() req: { user: { id: string } }) {
    const [clientSecret, existingCard] = await Promise.all([
      this.stripeService.createSetupIntent(req.user.id),
      this.stripeService.getSellerCard(req.user.id),
    ]);
    return { clientSecret, existingCard };
  }

  @Post('save-payment-method')
  async savePaymentMethod(
    @Req() req: { user: { id: string } },
    @Body() body: { setupIntentId: string },
  ) {
    await this.stripeService.savePaymentMethod(req.user.id, body.setupIntentId);
    return { ok: true };
  }
}
