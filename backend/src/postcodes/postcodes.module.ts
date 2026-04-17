import { Module } from '@nestjs/common';
import { PostcodesService } from './postcodes.service';
import { PostcodesController } from './postcodes.controller';

@Module({
  controllers: [PostcodesController],
  providers: [PostcodesService],
  exports: [PostcodesService],
})
export class PostcodesModule {}
