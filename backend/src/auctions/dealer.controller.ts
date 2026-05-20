import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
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
import { S3Service } from '../s3/s3.service';

@Controller('dealer')
export class DealerController {
  constructor(
    private readonly auctionsService: AuctionsService,
    private readonly bids: BidsService,
    private readonly transactions: TransactionsService,
    private readonly revisedPrice: RevisedPriceService,
    private readonly s3: S3Service,
  ) {}

  // ─── Dealer listings (audience: 'dealers') ────────────────────────────────

  @Get('listings/fee')
  @UseGuards(AuthGuard)
  async getListingFee() {
    const basePence = await this.auctionsService.getListingFeePence();
    const activePromo = await this.auctionsService.getActivePromo();
    const effectivePence = activePromo
      ? this.auctionsService.applyPromoDiscount(
          basePence,
          activePromo.discountPercent,
        )
      : basePence;
    return {
      amountPence: effectivePence,
      amountGbp: effectivePence / 100,
      originalAmountPence: basePence,
      originalAmountGbp: basePence / 100,
      promo: activePromo
        ? {
            id: activePromo.id,
            name: activePromo.name,
            discountPercent: activePromo.discountPercent,
          }
        : null,
    };
  }

  @Get('listings/:id/bids')
  @UseGuards(AuthGuard)
  async getDealerAuctionBids(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    const bids = await this.bids.getDealerAuctionBids(id, req.user.id);
    if (!bids) throw new NotFoundException('Auction not found');
    const minIncrement = await this.auctionsService.getDealerBidMinIncrement();
    return { bids, minIncrement };
  }

  @Get('listings')
  @UseGuards(AuthGuard)
  findListings(@Req() req: { user: { id: string } }) {
    return this.auctionsService.findDealerListingsForDealer(req.user.id);
  }

  @Get('my-listings')
  @UseGuards(AuthGuard)
  findMyListings(@Req() req: { user: { id: string } }) {
    return this.auctionsService.findMyDealerListings(req.user.id);
  }

  @Post('listings')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FilesInterceptor('photos', 20, {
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
  async createListing(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() dto: CreateAuctionDto,
    @Req() req: { user: { id: string } },
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('At least one photo is required');
    }
    return this.auctionsService.createDealerListing(dto, files, req.user.id);
  }

  // ─── Bids / transactions ───────────────────────────────────────────────────

  @Get('bids')
  @UseGuards(AuthGuard)
  findBids(@Req() req: { user: { id: string } }) {
    return this.bids.findBidsForDealer(req.user.id);
  }

  @Get('transactions')
  @UseGuards(AuthGuard)
  findTransactions(@Req() req: { user: { id: string } }) {
    return this.transactions.findTransactionsForDealer(req.user.id);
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

  @Get('auctions')
  @UseGuards(AuthGuard)
  findAuctions(@Req() req: { user: { id: string } }) {
    return this.auctionsService.findForDealer(req.user.id);
  }

  @Get('auctions/:id')
  @UseGuards(AuthGuard)
  async findOne(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    const auction = await this.auctionsService.findOneForDealer(
      id,
      req.user.id,
    );
    if (!auction) throw new NotFoundException('Auction not found');
    return auction;
  }

  @Post('auctions/:id/bid')
  @UseGuards(AuthGuard)
  async placeBid(
    @Param('id') id: string,
    @Body() body: { amount: number },
    @Req() req: { user: { id: string } },
  ) {
    const amount = Number(body.amount);
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new BadRequestException(
        'amount must be a positive integer (whole GBP)',
      );
    }
    return this.bids.placeBid(id, req.user.id, amount);
  }

  @Delete('auctions/:id/bid')
  @UseGuards(AuthGuard)
  async removeBid(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    const removed = await this.bids.removeBid(id, req.user.id);
    if (!removed) throw new NotFoundException('Bid not found');
    return { ok: true };
  }

  // POST /dealer/upload-documents removed — replaced by authenticated
  // POST /dealer/documents in DealerDocumentsController.
}
