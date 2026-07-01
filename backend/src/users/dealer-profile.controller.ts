import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { UsersService } from './users.service';

// Public dealer "business card". Distinct from the dealer's own account page;
// access is gated in the service (dealers see any dealer, sellers only after an
// initiated transaction) to preserve blind bidding.
@Controller('dealers')
@UseGuards(AuthGuard)
export class DealerProfileController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id/profile')
  getProfile(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.usersService.getPublicDealerProfile(req.user.id, id);
  }
}
