import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CreateFunnelDraftDto } from './dto/create-funnel-draft.dto';
import { FunnelDraftsService } from './funnel-drafts.service';

@Controller('funnel-drafts')
export class FunnelDraftsController {
  constructor(private readonly service: FunnelDraftsService) {}

  // Public — backs the anonymous landing funnel's "send to auction" handoff.
  // Rate-limited: this is real S3 + DB spend with no account behind it.
  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle({ 'funnel-drafts': { limit: 10, ttl: 60 * 60 * 1000 } })
  @UseInterceptors(
    FilesInterceptor('photos', 1, {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
          cb(new BadRequestException('Only image files are allowed'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async create(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() dto: CreateFunnelDraftDto,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('A photo is required');
    }
    return this.service.create(dto, files[0]);
  }

  // Public — the handle itself is the secret (same trust boundary as a
  // password-reset token). Read-only, does not consume.
  @Get(':handle')
  async findOne(@Param('handle', ParseUUIDPipe) handle: string) {
    const draft = await this.service.findByHandle(handle);
    if (!draft) throw new NotFoundException();
    return draft;
  }
}
