import { Module, forwardRef } from '@nestjs/common';
import { ReferralsService } from '@src/referrals/referrals.service';
import { DbModule } from '@src/db/db.module';
import { UsersModule } from '@src/users/users.module';
import { BotModule } from '@src/bot/bot.module';

@Module({
  imports: [DbModule, UsersModule, forwardRef(() => BotModule)],
  providers: [ReferralsService],
  exports: [ReferralsService],
})
export class ReferralsModule {} 