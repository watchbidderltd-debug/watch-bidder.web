import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { S3Module } from './s3/s3.module';
import { AuctionsModule } from './auctions/auctions.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    S3Module,
    AuctionsModule,
    UsersModule,
  ],
})
export class AppModule {}
