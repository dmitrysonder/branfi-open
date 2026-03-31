import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RedditService } from './reddit.service';

@Module({
  imports: [ConfigModule],
  providers: [RedditService],
  exports: [RedditService],
})
export class ExternalProvidersModule {}
