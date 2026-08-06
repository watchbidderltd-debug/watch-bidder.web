import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { DealerGuard } from '../auth/dealer.guard';
import { OffersService } from './offers.service';
import { BuyAtAskingPriceDto } from './dto/buy-at-asking-price.dto';
import { ContestReviewDto } from './dto/contest-review.dto';
import { CreateOfferDto } from './dto/create-offer.dto';
import { CreateReviewDto } from './dto/create-review.dto';
import { RaiseDealDisputeDto } from './dto/raise-deal-dispute.dto';
import { ReplyReviewDto } from './dto/reply-review.dto';

@Controller('dealer')
@UseGuards(DealerGuard)
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  // ─── Offers ────────────────────────────────────────────────────────────────

  @Post('inventory/:itemId/offers')
  makeOffer(
    @Param('itemId') itemId: string,
    @Body() dto: CreateOfferDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.makeOffer(itemId, req.user.id, dto);
  }

  @Post('inventory/:itemId/buy')
  buyAtAskingPrice(
    @Param('itemId') itemId: string,
    @Body() dto: BuyAtAskingPriceDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.buyAtAskingPrice(itemId, req.user.id, dto);
  }

  @Get('offers/sent')
  findSent(@Req() req: { user: { id: string } }) {
    return this.offers.findSent(req.user.id);
  }

  @Get('offers/received')
  findReceived(@Req() req: { user: { id: string } }) {
    return this.offers.findReceived(req.user.id);
  }

  @Post('offers/:id/withdraw')
  withdraw(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.offers.withdrawOffer(id, req.user.id);
  }

  @Post('offers/:id/accept')
  accept(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.offers.acceptOffer(id, req.user.id);
  }

  @Post('offers/:id/decline')
  decline(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.offers.declineOffer(id, req.user.id);
  }

  // ─── Deals ───────────────────────────────────────────────────────────────

  @Get('deals')
  findDeals(@Req() req: { user: { id: string } }) {
    return this.offers.findDeals(req.user.id);
  }

  // Declared before `deals/:id` so the router does not match 'review-prompts'
  // as a deal id.
  @Get('deals/review-prompts')
  reviewPrompts(@Req() req: { user: { id: string } }) {
    return this.offers.getReviewPrompts(req.user.id);
  }

  @Get('deals/:id')
  findDeal(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.offers.findDeal(id, req.user.id);
  }

  @Post('deals/:id/complete')
  complete(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.offers.completeDeal(id, req.user.id);
  }

  @Post('deals/:id/cancel')
  cancel(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.offers.cancelDeal(id, req.user.id);
  }

  @Post('deals/:id/review')
  createReview(
    @Param('id') id: string,
    @Body() dto: CreateReviewDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.createReview(id, req.user.id, dto);
  }

  @Post('reviews/:id/reply')
  replyToReview(
    @Param('id') id: string,
    @Body() dto: ReplyReviewDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.replyToReview(id, req.user.id, dto);
  }

  @Post('reviews/:id/contest')
  contestReview(
    @Param('id') id: string,
    @Body() dto: ContestReviewDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.contestReview(id, req.user.id, dto);
  }

  @Post('deals/:id/review-prompt/dismiss')
  dismissReviewPrompt(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.dismissReviewPrompt(id, req.user.id);
  }

  @Get('dealers/:id/reviewable-deals')
  reviewableDeals(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.getReviewableDealCount(req.user.id, id);
  }

  @Post('deals/:id/dispute')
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
  raiseDispute(
    @Param('id') id: string,
    @Body() dto: RaiseDealDisputeDto,
    @UploadedFiles() files: Express.Multer.File[],
    @Req() req: { user: { id: string } },
  ) {
    return this.offers.raiseDealDispute(id, req.user.id, dto, files ?? []);
  }
}
