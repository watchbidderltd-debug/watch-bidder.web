import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../admin/admin.guard';
import { DealerDocumentsService } from './dealer-documents.service';

@Controller('admin/dealers/:dealerId/documents')
@UseGuards(AdminGuard)
export class AdminDealerDocumentsController {
  constructor(private readonly service: DealerDocumentsService) {}

  @Get()
  list(@Param('dealerId') dealerId: string) {
    return this.service.listForApplication(dealerId);
  }

  @Get(':docId/signed-url')
  signedUrl(
    @Param('dealerId') dealerId: string,
    @Param('docId') docId: string,
    @Query('mode') mode?: string,
  ) {
    const m = mode === 'download' ? 'download' : 'inline';
    if (mode && mode !== 'download' && mode !== 'inline') {
      throw new BadRequestException("mode must be 'inline' or 'download'");
    }
    return this.service.getSignedUrlForAdmin(dealerId, docId, m);
  }
}
