import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { AuctionsService } from './auctions.service';

@Controller('dealer')
export class DealerController {
  constructor(private readonly auctionsService: AuctionsService) {}

  @Get('auctions')
  @UseGuards(AuthGuard)
  findAuctions(@Req() req: { user: { id: string } }) {
    return this.auctionsService.findForDealer(req.user.id);
  }
}
