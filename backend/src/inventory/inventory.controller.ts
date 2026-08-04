import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { DealerGuard } from '../auth/dealer.guard';
import { InventoryService } from './inventory.service';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateInventoryItemDto } from './dto/update-inventory-item.dto';

const photosInterceptor = FilesInterceptor('photos', 20, {
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new BadRequestException('Only image files are allowed'), false);
    } else {
      cb(null, true);
    }
  },
});

@Controller('dealer/inventory')
@UseGuards(DealerGuard)
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  // ─── Static routes (declared before :id) ──────────────────────────────────

  @Get('mine')
  findMine(@Req() req: { user: { id: string } }) {
    return this.inventory.findMine(req.user.id);
  }

  @Get('browse')
  browse(@Req() req: { user: { id: string } }) {
    return this.inventory.browse(req.user.id);
  }

  @Get('favourites')
  findFavourites(@Req() req: { user: { id: string } }) {
    return this.inventory.findFavourites(req.user.id);
  }

  @Get('dealer/:dealerId')
  storefront(
    @Param('dealerId') dealerId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.inventory.findDealerStorefront(dealerId, req.user.id);
  }

  @Post()
  @UseInterceptors(photosInterceptor)
  async create(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() dto: CreateInventoryItemDto,
    @Req() req: { user: { id: string } },
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('At least one photo is required');
    }
    return this.inventory.create(dto, files, req.user.id);
  }

  // ─── Item routes ──────────────────────────────────────────────────────────

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.inventory.findOne(id, req.user.id);
  }

  @Get(':id/similar')
  similar(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.inventory.findSimilar(id, req.user.id);
  }

  @Patch(':id')
  @UseInterceptors(photosInterceptor)
  update(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Body() dto: UpdateInventoryItemDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.inventory.update(id, dto, files ?? [], req.user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.inventory.remove(id, req.user.id);
  }

  // ─── Favourites (wishlist) ──────────────────────────────────────────────────

  @Post(':id/favourite')
  addFavourite(@Param('id') id: string, @Req() req: { user: { id: string } }) {
    return this.inventory.addFavourite(id, req.user.id);
  }

  @Delete(':id/favourite')
  removeFavourite(
    @Param('id') id: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.inventory.removeFavourite(id, req.user.id);
  }
}
