import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from '@nestjs/config';
import { EQueueNames } from '@src/jobs/types';
import { FlowProducer } from 'bullmq';
import { ContentModule } from '@src/content/content.module';
import { DbModule } from '@src/db/db.module';
import { DigestProcessor } from '@src/jobs/digest.processor';
import { CronService } from '@src/jobs/cron.service';
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        connection: {
          host: configService.get('REDIS_HOST'),
          port: Number(configService.get('REDIS_PORT')),
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue(
      {
        name: EQueueNames.TG,
      },
      {
        name: EQueueNames.AI,
      },
      {
        name: EQueueNames.PARSING,
      },
      {
        name: EQueueNames.DIGEST,
      },
      {
        name: EQueueNames.PROCESSING,
      },
      {
        name: EQueueNames.CUSTOM_NEWS,
      },
      {
        name: EQueueNames.SEND_DIGEST_QUEUE,
      },
      {
        name: EQueueNames.GET_SOURCES,
      },
    ),
    ContentModule,
    DbModule,
  ],
  providers: [
    {
      provide: FlowProducer,
      useFactory: async (configService: ConfigService) => {
        return new FlowProducer({
          connection: {
            host: configService.get('REDIS_HOST'),
            port: Number(configService.get('REDIS_PORT')),
          },
        });
      },
      inject: [ConfigService],
    },
    CronService,
    DigestProcessor,
  ],
  exports: [BullModule, FlowProducer],
})
export class JobsModule {}
