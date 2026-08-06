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

  // The trust signals alone, for the identity block on a listing page. Same
  // access gate as the full card — a listing just should not pay for the whole
  // card (every review, deal volume, tenure, vouch state) to show three numbers.
  @Get(':id/reputation')
  getReputation(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.usersService.getDealerReputation(req.user.id, id);
  }

  // The rating summary plus the handful of most recent reviews, for the section
  // at the foot of a dealer-owned listing. Between the two reads above: more
  // than the three numbers the identity block needs, far less than the whole
  // card. Same access gate as both.
  @Get(':id/reviews')
  getRecentReviews(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.usersService.getDealerRecentReviews(req.user.id, id);
  }
}
