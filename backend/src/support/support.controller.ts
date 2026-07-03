import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CreateSupportRequestDto } from './dto/create-support-request.dto';
import { SupportService } from './support.service';

@Controller('support')
@UseGuards(AuthGuard)
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Post()
  submit(
    @Req() req: { user: { id: string } },
    @Body() dto: CreateSupportRequestDto,
  ) {
    return this.support.submit(req.user.id, dto);
  }
}
