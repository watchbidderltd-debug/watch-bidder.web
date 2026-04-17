import { Controller, Get, Query, BadRequestException } from '@nestjs/common';
import { PostcodesService } from './postcodes.service';

@Controller('postcodes')
export class PostcodesController {
  constructor(private readonly postcodesService: PostcodesService) {}

  @Get('search')
  async search(@Query('q') q: string) {
    if (!q || q.trim().length < 4) {
      throw new BadRequestException('Query must be at least 4 characters');
    }
    return this.postcodesService.searchPostcodes(q.trim());
  }
}
