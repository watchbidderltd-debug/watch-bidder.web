import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { SearchService } from './search.service';

// Dealer-only global search. Access (role === 'dealer' + paywall) is enforced by
// the frontend /dealer layout, matching the sibling dealer/inventory and
// dealer/directory surfaces; the guard here just resolves the viewer.
@Controller('dealer/search')
@UseGuards(AuthGuard)
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  find(@Query('q') q: string, @Req() req: { user: { id: string } }) {
    return this.search.search(req.user.id, q ?? '');
  }
}
