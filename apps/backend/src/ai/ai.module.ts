import { Module } from '@nestjs/common';
import { AIService } from '@src/ai/ai.service';
import { JobsModule } from '@src/jobs/jobs.module';
import {
  AIProcessor,
  CustomNewsProcessor,
  ProcessingProcessor,
} from '@src/ai/ai.processor';
import { RedisModule } from '@src/redis/redis.module';
import { ContentModule } from '@src/content/content.module';
import { UsersModule } from '@src/users/users.module';
import { UsageModule } from '@src/usage/usage.module';
import { ExternalProvidersModule } from '@src/external/external.module';
import { RssHubModule } from '@src/rsshub/rsshub.module';
@Module({
  imports: [
    JobsModule,
    RedisModule,
    ContentModule,
    UsersModule,
    UsageModule,
    ExternalProvidersModule,
    RssHubModule,
  ],
  providers: [
    AIService,
    AIProcessor,
    CustomNewsProcessor,
    ProcessingProcessor,
  ],
  exports: [AIService],
})
export class AIModule {}
