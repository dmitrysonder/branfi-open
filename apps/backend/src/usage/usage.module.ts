import { Module } from '@nestjs/common';
import { DbModule } from '@src/db/db.module';
import { UsageService } from '@src/usage/usage.service';

@Module({
  imports: [DbModule],
  providers: [UsageService],
  exports: [UsageService],
})
export class UsageModule {}
