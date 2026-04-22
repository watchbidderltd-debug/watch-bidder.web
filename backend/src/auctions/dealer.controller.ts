import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { AuctionsService } from './auctions.service';
import { S3Service } from '../s3/s3.service';

@Controller('dealer')
export class DealerController {
  constructor(
    private readonly auctionsService: AuctionsService,
    private readonly s3: S3Service,
  ) {}

  @Get('auctions')
  @UseGuards(AuthGuard)
  findAuctions(@Req() req: { user: { id: string } }) {
    return this.auctionsService.findForDealer(req.user.id);
  }

  @Post('upload-documents')
  @UseInterceptors(
    FilesInterceptor('documents', 10, {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_, file, cb) => {
        const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
        if (!allowed.includes(file.mimetype)) {
          cb(new BadRequestException('Only PDF, JPG, and PNG files are allowed'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async uploadDocuments(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('At least one document is required');
    }
    const urls = await Promise.all(
      files.map((f) => this.s3.upload(f)),
    );
    return { urls };
  }
}
