import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { UsersService } from './users.service';

// Dealer-only map surface. Access (role === 'dealer' + paywall) is enforced by
// the frontend /dealer layout, matching the existing dealer/inventory surface;
// the guard here just resolves the viewer so we can exclude their own pin.
@Controller('dealer/directory')
@UseGuards(AuthGuard)
export class DealerDirectoryController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list(@Req() req: { user: { id: string } }) {
    return this.usersService.listDealerDirectory(req.user.id);
  }
}
