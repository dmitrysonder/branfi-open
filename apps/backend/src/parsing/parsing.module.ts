import { Module } from '@nestjs/common';
import { JobsModule } from '@src/jobs/jobs.module';
import { ContentModule } from '@src/content/content.module';
import { AIModule } from '@src/ai/ai.module';
import { ParsingService } from '@src/parsing/parsing.service';
import { ParsingProcessor } from '@src/parsing/parsing.processor';

@Module({
  imports: [JobsModule, ContentModule, AIModule],
  providers: [ParsingService, ParsingProcessor],
  exports: [ParsingService],
})
export class ParsingModule {}
