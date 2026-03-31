import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { EQueueNames } from '@src/jobs/types';
import { ParsingService } from './parsing.service';

@Processor(EQueueNames.PARSING, { concurrency: 2 })
export class ParsingProcessor extends WorkerHost {
  constructor(private readonly parsing: ParsingService) {
    super();
  }

  async process(job: Job<any>): Promise<any> {
    const { url, since } = job.data;
    await this.parsing.parseSource({ url, since });
    return { status: 'ok' };
  }
}
