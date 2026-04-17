import { Module } from '@nestjs/common';
import { WatchRecognitionController } from './watch-recognition.controller';
import { WatchRecognitionService } from './watch-recognition.service';

@Module({
  controllers: [WatchRecognitionController],
  providers: [WatchRecognitionService],
})
export class WatchRecognitionModule {}
