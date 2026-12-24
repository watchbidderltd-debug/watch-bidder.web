import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthGuard } from '../auth/auth.guard';
import { ValuationDto } from './dto/valuation.dto';
import { WatchRecognitionService } from './watch-recognition.service';

const IMAGE_FILE_FILTER = (
  _req: unknown,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (!file.mimetype.startsWith('image/')) {
    cb(new BadRequestException('Only image files are allowed'), false);
  } else {
    cb(null, true);
  }
};

@Controller('watch-recognition')
export class WatchRecognitionController {
  constructor(private readonly service: WatchRecognitionService) {}

  @Post()
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FilesInterceptor('photos', 10, {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: IMAGE_FILE_FILTER,
    }),
  )
  async recognise(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('At least one photo is required');
    }
    return this.service.recognise(files);
  }

  // Unauthenticated — backs the anonymous "upload a photo" seller funnel.
  // Single photo only (vs. 10 above) and rate-limited per IP: this is the
  // only public endpoint in the app that spends real OpenRouter budget per
  // call, so it needs its own tighter cap.
  @Post('public')
  @UseGuards(ThrottlerGuard)
  @Throttle({ 'watch-recognition-public': { limit: 5, ttl: 60 * 60 * 1000 } })
  @SkipThrottle({ 'watch-valuation-public': true })
  @UseInterceptors(
    FilesInterceptor('photos', 1, {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: IMAGE_FILE_FILTER,
    }),
  )
  async recognisePublic(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('A photo is required');
    }
    return this.service.recognise(files);
  }

  // Runs after the condition step: the confirmed details plus condition, box
  // and papers. Text-only, so far cheaper than recognition.
  @Post('valuation')
  @UseGuards(AuthGuard)
  valuate(@Body() dto: ValuationDto) {
    return this.service.valuate(dto);
  }

  // Public twin for the anonymous funnel. Its own bucket, so a visitor who
  // goes back and changes condition doesn't eat into their recognition
  // allowance (and vice versa). Each throttler applies to every guarded
  // route unless skipped, hence the SkipThrottle on both public endpoints.
  @Post('valuation/public')
  @UseGuards(ThrottlerGuard)
  @Throttle({ 'watch-valuation-public': { limit: 15, ttl: 60 * 60 * 1000 } })
  @SkipThrottle({ 'watch-recognition-public': true })
  valuatePublic(@Body() dto: ValuationDto) {
    return this.service.valuate(dto);
  }
}
