import { Module } from '@nestjs/common';
import { DealerDocumentsController } from './dealer-documents.controller';
import { AdminDealerDocumentsController } from './admin-dealer-documents.controller';
import { DealerDocumentsService } from './dealer-documents.service';
import { AuthGuard } from '../auth/auth.guard';
import { AdminGuard } from '../admin/admin.guard';
import { S3Module } from '../s3/s3.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';

@Module({
  imports: [S3Module, PlatformSettingsModule],
  controllers: [DealerDocumentsController, AdminDealerDocumentsController],
  providers: [DealerDocumentsService, AuthGuard, AdminGuard],
})
export class DealerDocumentsModule {}
