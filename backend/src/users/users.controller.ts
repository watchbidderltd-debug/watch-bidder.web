import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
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

  @Delete('me')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  async deleteAccount(@Req() req: { user: { id: string } }) {
    await this.usersService.deleteAccount(req.user.id);
  }
}
