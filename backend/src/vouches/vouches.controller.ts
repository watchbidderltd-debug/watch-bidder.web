import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { VouchesService } from './vouches.service';

// Dealer-to-dealer vouching. Create/revoke hang off the vouchee's id
// (`dealers/:id/vouch`); the management list is the viewer's own (`dealer/vouches`).
@Controller()
@UseGuards(AuthGuard)
export class VouchesController {
  constructor(private readonly vouches: VouchesService) {}

  @Post('dealers/:id/vouch')
  @HttpCode(204)
  async vouch(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ): Promise<void> {
    await this.vouches.createVouch(req.user.id, id);
  }

  @Delete('dealers/:id/vouch')
  @HttpCode(204)
  async revoke(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ): Promise<void> {
    await this.vouches.revokeVouch(req.user.id, id);
  }

  @Get('dealer/vouches')
  listGiven(@Req() req: { user: { id: string } }) {
    return this.vouches.listGivenVouches(req.user.id);
  }
}
