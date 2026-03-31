import { Module } from '@nestjs/common';
import { RssHubService } from '@src/rsshub/rsshub.service';

@Module({
  imports: [],
  providers: [RssHubService],
  exports: [RssHubService],
})
export class RssHubModule {}
