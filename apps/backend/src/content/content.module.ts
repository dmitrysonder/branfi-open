import { Module } from '@nestjs/common';
import { ContentService } from '@src/content/content.service';
import { DbModule } from '@src/db/db.module';

@Module({
  imports: [DbModule],
  providers: [ContentService],
  exports: [ContentService],
})
export class ContentModule {}
