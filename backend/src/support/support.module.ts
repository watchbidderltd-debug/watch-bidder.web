import { Module } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  controllers: [SupportController],
  providers: [SupportService, AuthGuard],
})
export class SupportModule {}
