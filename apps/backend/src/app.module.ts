import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerModule } from 'nestjs-pino';
import { loggerConfig } from '@src/logger.config';
import { ApiController } from '@src/api/api.controller';
import { PaymentsController } from '@src/api/payments.controller';
import { RedisModule } from '@src/redis/redis.module';
import { BotModule } from '@src/bot/bot.module';
import { DbModule } from '@src/db/db.module';
import { UsersModule } from '@src/users/users.module';
import { ContentModule } from '@src/content/content.module';
import { ParsingModule } from '@src/parsing/parsing.module';
import { PaymentsModule } from '@src/payments/payments.module';

@Module({
  imports: [
    LoggerModule.forRoot(loggerConfig),
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ScheduleModule.forRoot(),
    RedisModule,
    BotModule,
    DbModule,
    UsersModule,
    ContentModule,
    ParsingModule,
    PaymentsModule,
  ],
  controllers: [ApiController, PaymentsController],
  providers: [],
})
export class AppModule {}
