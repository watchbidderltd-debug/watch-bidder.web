import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { DealerGuard } from '../auth/dealer.guard';
import { SearchService } from './search.service';

// Dealer-only global search, enforced here by DealerGuard — results include
// dealer names, locations and reliability, so the frontend /dealer layout must
// not be the only gate. The guard also resolves the viewer, whose location and
// audience filters shape the eligible set.
@Controller('dealer/search')
@UseGuards(DealerGuard)
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  find(@Query('q') q: string, @Req() req: { user: { id: string } }) {
    return this.search.search(req.user.id, q ?? '');
  }
}
