import { Module } from '@nestjs/common';
import { DbService } from '@src/db/db.service';

@Module({
  imports: [],
  providers: [DbService],
  exports: [DbService],
})
export class DbModule {}
