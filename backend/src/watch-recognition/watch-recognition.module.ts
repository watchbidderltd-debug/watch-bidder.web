import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { WatchRecognitionController } from './watch-recognition.controller';
import { WatchRecognitionService } from './watch-recognition.service';

@Module({
  imports: [
    // Scoped to this module only — guards the public recognition endpoint's
    // OpenRouter spend, not applied anywhere else in the app.
    ThrottlerModule.forRoot([
      { name: 'watch-recognition-public', ttl: 60 * 60 * 1000, limit: 5 },
      { name: 'watch-valuation-public', ttl: 60 * 60 * 1000, limit: 15 },
    ]),
  ],
  controllers: [WatchRecognitionController],
  providers: [WatchRecognitionService],
})
export class WatchRecognitionModule {}
