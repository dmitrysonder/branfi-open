import { Module } from '@nestjs/common';
import { BotService } from '@src/bot/bot.service';
import { BotProcessor, GetSourcesProcessor, SendDigestProcessor } from '@src/bot/bot.processor';
import { JobsModule } from '@src/jobs/jobs.module';
import { AIModule } from '@src/ai/ai.module';
import { UsersModule } from '@src/users/users.module';
import { ContentModule } from '@src/content/content.module';
import { PaymentsModule } from '@src/payments/payments.module';
import { ReferralsModule } from '@src/referrals/referrals.module';
import { UsageModule } from '@src/usage/usage.module';

@Module({
  imports: [
    JobsModule,
    AIModule,
    UsersModule,
    ContentModule,
    PaymentsModule,
    ReferralsModule,
    UsageModule,
  ],
  providers: [BotService, BotProcessor, GetSourcesProcessor, SendDigestProcessor],
  exports: [BotService],
})
export class BotModule {}
