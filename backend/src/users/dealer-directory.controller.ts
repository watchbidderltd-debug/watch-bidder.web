import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { DealerGuard } from '../auth/dealer.guard';
import { UsersService } from './users.service';

// Dealer-only map surface, enforced here by DealerGuard — this returns every
// approved dealer's name, formatted address and exact coordinates, so the
// frontend /dealer layout must not be the only gate. The guard also resolves
// the viewer so we can exclude their own pin.
@Controller('dealer/directory')
@UseGuards(DealerGuard)
export class DealerDirectoryController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list(@Req() req: { user: { id: string } }) {
    return this.usersService.listDealerDirectory(req.user.id);
  }
}
