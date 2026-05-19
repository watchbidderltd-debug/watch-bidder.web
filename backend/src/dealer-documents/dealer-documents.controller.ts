import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { DealerDocumentsService } from './dealer-documents.service';

@Controller('dealer/documents')
@UseGuards(AuthGuard)
export class DealerDocumentsController {
  constructor(private readonly service: DealerDocumentsService) {}

  @Get()
  list(@Req() req: { user: { id: string } }) {
    return this.service.listForUser(req.user.id);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      // Hard upper bound — actual configurable limit enforced in service.
      limits: { fileSize: 100 * 1024 * 1024 },
    }),
  )
  async upload(
    @Req() req: { user: { id: string } },
    @UploadedFile() file: Express.Multer.File,
    @Body('documentType') documentType: string,
  ) {
    if (!documentType) {
      throw new BadRequestException('documentType is required');
    }
    return this.service.upload(req.user.id, documentType, file);
  }

  @Delete(':id')
  async remove(
    @Req() req: { user: { id: string } },
    @Param('id') id: string,
  ) {
    await this.service.deleteOwn(req.user.id, id);
    return { ok: true };
  }
}
