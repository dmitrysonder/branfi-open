import { Processor, WorkerHost } from '@nestjs/bullmq';
import { EQueueNames } from 'src/jobs/types';
import { Job } from 'bullmq';
import { Inject } from '@nestjs/common';
import { BotService } from '@src/bot/bot.service';

@Processor(EQueueNames.TG, {
  concurrency: 30,
  limiter: { max: 30, duration: 1000 },
})
export class BotProcessor extends WorkerHost {
  constructor(@Inject(BotService) private readonly bot: BotService) {
    super();
  }

  async process(job: Job<any>) {
    const { chatId, userMessage, response, saveHistory, options } = job.data;
    await this.bot.sendMessage({ chatId, userMessage, response, saveHistory, options });
  }
}

@Processor(EQueueNames.GET_SOURCES, { concurrency: 30 })
export class GetSourcesProcessor extends WorkerHost {
  constructor(private readonly bot: BotService) {
    super();
  }

  async process(job: Job<any>) {
    const { topicId, user } = job.data;
    await this.bot.generateSources({ user, topicId, ctx: null, messageId: undefined });
    return { status: 'ok' };
  }
}

@Processor(EQueueNames.SEND_DIGEST_QUEUE, { concurrency: 30 })
export class SendDigestProcessor extends WorkerHost {
  constructor(private readonly bot: BotService) {
    super();
  }

  async process(job: Job<any>) {
    const { topicId, user, force, byCron, userMessage, alwaysPremium, messageId } = job.data;
    await this.bot.sendDigest({ topicId, user, force, byCron, userMessage, alwaysPremium, messageId });
    return { status: 'ok' };
  }
}
