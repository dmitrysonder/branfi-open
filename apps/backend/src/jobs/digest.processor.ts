import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { EJobNames, EQueueNames } from '@src/jobs/types';
import { ContentService } from '@src/content/content.service';
import { FlowProducer } from 'bullmq';
import { Logger } from '@nestjs/common';
import { Plan, SourceType } from '@prisma/client';

@Processor(EQueueNames.DIGEST, { concurrency: 20 })
export class DigestProcessor extends WorkerHost {
  private readonly logger = new Logger(DigestProcessor.name);

  constructor(
    private readonly content: ContentService,
    private readonly flowProducer: FlowProducer,
  ) {
    super();
  }

  /**
   * For each topic we schedule child parsing jobs for every source and a parent
   * AI digest compilation job. We leverage BullMQ FlowProducer to ensure the
   * digest (GET_NEWS) runs only after all parsing jobs are complete.
   */
  async process(job: Job<any>): Promise<any> {
    const { topicId, byCron } = job.data;

    // Retrieve topic with sources and user
    const topic = await this.content.getTopicById(topicId);
    if (!topic) {
      this.logger.warn(`Topic ${topicId} not found`);
      return { status: 'topic_not_found' };
    }

    // Fetch all topic-user links
    const links = await this.content.getTopicUsers(topicId, true);

    if (!links.length) {
      this.logger.warn(`No users linked to topic ${topicId}`);
      return { status: 'no_users' };
    }

    const premiumUsers = links.filter((l) => l.user.plan === Plan.PREMIUM);
    const randomUser =
      premiumUsers.length > 0
        ? premiumUsers[Math.floor(Math.random() * premiumUsers.length)]
        : links[Math.floor(Math.random() * links.length)];

    const childJobs = topic.sources
      .filter((s) => s.source.type !== SourceType.REDDIT)
      .map((ts) => {
        return {
          name: EJobNames.PARSE_SOURCE,
          queueName: EQueueNames.PARSING,
          data: {
            url: ts.source.url,
            since: ts.source.lastParsed,
            userId: randomUser.userId,
          },
          opts: {
            removeOnComplete: true,
            removeOnFail: true,
            jobId: ts.source.id,
          },
        } as const;
      });

    for (const link of links) {
      const user = link.user;

      await this.flowProducer.add({
        name: EJobNames.SEND_DIGEST,
        queueName: EQueueNames.SEND_DIGEST_QUEUE,
        data: { topicId: topic.id, user, byCron, alwaysPremium: true },
        opts: {
          removeOnComplete: true,
          removeOnFail: true,
          jobId: `${topic.id}:${user.id}:digest:${Date.now()}`,
        },
        children: childJobs,
      });
    }

    return { status: 'queued', users: links.length };
  }
}
