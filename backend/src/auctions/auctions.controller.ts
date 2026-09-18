import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { AuctionsService } from './auctions.service';
import { BidsService } from './bids.service';
import { TransactionsService } from './transactions.service';
import { RevisedPriceService } from './revised-price.service';
import { CreateAuctionDto } from './dto/create-auction.dto';

@Controller('auctions')
export class AuctionsController {
  constructor(
    private readonly auctionsService: AuctionsService,
    private readonly bids: BidsService,
    private readonly transactions: TransactionsService,
    private readonly revisedPrice: RevisedPriceService,
  ) {}

  @Post()
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FilesInterceptor('photos', 20, {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB per file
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
    @Body() dto: CreateAuctionDto,
    @Req() req: { user: { id: string } },
  ) {
    const hasFiles = files && files.length > 0;
    const hasExisting = (dto.existingPhotos?.length ?? 0) > 0;
    if (!hasFiles && !hasExisting && !dto.draftHandle) {
      throw new BadRequestException('At least one photo is required');
    }
    return this.auctionsService.create(dto, files ?? [], req.user.id);
  }

  @Get('mine')
  @UseGuards(AuthGuard)
  async findMine(@Req() req: { user: { id: string } }) {
    return this.auctionsService.findMine(req.user.id);
  }

  // Live eligible-dealer count for the listing-setup radius control.
  // `radius` omitted (or 'nationwide') means no radius filter.
  @Get('dealer-reach')
  @UseGuards(AuthGuard)
  async dealerReach(
    @Query('radius') radius: string | undefined,
    @Req() req: { user: { id: string } },
  ) {
    let radiusMiles: number | null = null;
    if (radius != null && radius !== 'nationwide') {
      const parsed = Number(radius);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new BadRequestException('radius must be a positive number');
      }
      radiusMiles = parsed;
    }
    return this.auctionsService.countEligibleDealers(req.user.id, radiusMiles);
  }

  @Get('mine/past')
  @UseGuards(AuthGuard)
  async findMinePast(@Req() req: { user: { id: string } }) {
    return this.auctionsService.findMinePast(req.user.id);
  }

  @Get('transactions')
  @UseGuards(AuthGuard)
  findTransactions(@Req() req: { user: { id: string } }) {
    return this.transactions.findTransactionsForSeller(req.user.id);
  }

  // Public: no session required. Feeds the "recently sold" carousel on the
  // seller landing page.
  @Get('recently-sold')
  findRecentlySold() {
    return this.transactions.findRecentlySold();
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  async findOne(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    const auction = await this.auctionsService.findOne(id, req.user.id);
    if (!auction) throw new NotFoundException('Auction not found');
    return auction;
  }

  @Get(':id/bids')
  @UseGuards(AuthGuard)
  async getBids(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    const bids = await this.bids.getBids(id, req.user.id);
    if (!bids) throw new NotFoundException('Auction not found');
    return bids;
  }

  @Post(':id/bids/:bidId/accept')
  @UseGuards(AuthGuard)
  async acceptBid(
    @Param('id') id: string,
    @Param('bidId') bidId: string,
    @Req() req: { user: { id: string } },
  ) {
    const result = await this.bids.acceptBid(id, bidId, req.user.id);
    if (!result) throw new NotFoundException('Auction or bid not found');
    return result;
  }

  @Get('transactions/:id/events')
  @UseGuards(AuthGuard)
  async getTransactionEvents(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    const events = await this.transactions.getTransactionEvents(
      id,
      req.user.id,
    );
    if (!events) throw new NotFoundException('Transaction not found');
    return events;
  }

  @Get('transactions/:id')
  @UseGuards(AuthGuard)
  async getTransaction(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    const tx = await this.transactions.getTransaction(id, req.user.id);
    if (!tx) throw new NotFoundException('Transaction not found');
    return tx;
  }

  @Patch('transactions/:id')
  @UseGuards(AuthGuard)
  async updateTransaction(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @Req() req: { user: { id: string } },
  ) {
    const tx = await this.transactions.updateTransaction(id, req.user.id, body);
    if (!tx) throw new NotFoundException('Transaction not found');
    return tx;
  }

  @Post('transactions/:id/disputes')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FilesInterceptor('evidence', 5, {
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
          cb(new BadRequestException('Only image evidence is allowed'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async raiseTransactionDispute(
    @Param('id') id: string,
    @Body()
    body: {
      issueCategory?: string;
      description?: string;
      preferredOutcome?: string;
      additionalNotes?: string;
    },
    @UploadedFiles() files: Express.Multer.File[],
    @Req() req: { user: { id: string } },
  ) {
    const result = await this.transactions.raiseDispute(
      id,
      req.user.id,
      {
        issueCategory: body.issueCategory ?? '',
        description: body.description ?? '',
        preferredOutcome: body.preferredOutcome ?? '',
        additionalNotes: body.additionalNotes,
      },
      files ?? [],
    );
    if (!result) throw new NotFoundException('Transaction not found');
    return result;
  }

  @Post('transactions/:id/revised-price')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FilesInterceptor('photos', 5, {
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
  async proposeRevisedPrice(
    @Param('id') id: string,
    @Body() body: { amount?: string; reason?: string },
    @UploadedFiles() files: Express.Multer.File[],
    @Req() req: { user: { id: string } },
  ) {
    const amount = parseInt(body.amount ?? '');
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException('amount must be a positive integer');
    }
    if (!body.reason?.trim()) {
      throw new BadRequestException('reason is required');
    }
    const result = await this.revisedPrice.proposeRevisedPrice(
      id,
      req.user.id,
      { amount, reason: body.reason },
      files ?? [],
    );
    if (!result) throw new NotFoundException('Transaction not found');
    return result;
  }

  @Post('transactions/:id/revised-price/accept')
  @UseGuards(AuthGuard)
  async acceptRevisedPrice(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    const result = await this.revisedPrice.acceptRevisedPrice(id, req.user.id);
    if (!result) throw new NotFoundException('Transaction not found');
    return result;
  }

  @Post('transactions/:id/revised-price/reject')
  @UseGuards(AuthGuard)
  async rejectRevisedPrice(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    const result = await this.revisedPrice.rejectRevisedPrice(id, req.user.id);
    if (!result) throw new NotFoundException('Transaction not found');
    return result;
  }

  @Delete('transactions/:id/revised-price')
  @UseGuards(AuthGuard)
  async withdrawRevisedPrice(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    const result = await this.revisedPrice.withdrawRevisedPrice(
      id,
      req.user.id,
    );
    if (!result) throw new NotFoundException('Transaction not found');
    return result;
  }

  @Patch(':id/close')
  @UseGuards(AuthGuard)
  async close(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    const result = await this.auctionsService.close(id, req.user.id);
    if (!result)
      throw new NotFoundException('Auction not found or already closed');
    return result;
  }
}
