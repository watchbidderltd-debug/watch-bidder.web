import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Patch('me')
  @UseGuards(AuthGuard)
  async updateProfile(
    @Body() dto: UpdateProfileDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.usersService.updateProfile(req.user.id, dto);
  }

  @Post('me/avatar')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor('avatar', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
          cb(new BadRequestException('Only image files are allowed'), false);
        } else {
          cb(null, true);
        }
      },
    }),
  )
  async setAvatar(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: { user: { id: string } },
  ) {
    if (!file) {
      throw new BadRequestException('An image file is required');
    }
    const url = await this.usersService.setAvatar(req.user.id, file);
    return { url };
  }

  @Delete('me/avatar')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async removeAvatar(@Req() req: { user: { id: string } }) {
    await this.usersService.removeAvatar(req.user.id);
  }

  @Delete('me')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async deleteAccount(@Req() req: { user: { id: string } }) {
    await this.usersService.deleteAccount(req.user.id);
  }
}
