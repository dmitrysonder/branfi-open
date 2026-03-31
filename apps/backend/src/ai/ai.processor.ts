import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AIService } from './ai.service';
import { EQueueNames } from '@src/jobs/types';
import { EAiRequestType } from '@src/ai/ai.types';

@Processor(EQueueNames.AI, { concurrency: 60 })
export class AIProcessor extends WorkerHost {
  constructor(private readonly aiService: AIService) {
    super();
  }
  async process(job: Job<any>) {
    const { prompt, messages, systemPrompt, model, format, temperature, userId } = job.data;
    const response = await this.aiService.generateResponse({
      prompt,
      messages,
      systemPrompt,
      model,
      format,
      temperature,
      userId,
      requestType: EAiRequestType.chat,
    });
    return response;
  }
}

@Processor(EQueueNames.CUSTOM_NEWS, { concurrency: 30 })
export class CustomNewsProcessor extends WorkerHost {
  constructor(private readonly aiService: AIService) {
    super();
  }

  async process(job: Job<any>) {
    const { user, prompt } = job.data;
    await this.aiService.generateCustomNews({ user, prompt });
    return { status: 'ok' };
  }
}

@Processor(EQueueNames.PROCESSING, { concurrency: 60 })
export class ProcessingProcessor extends WorkerHost {
  constructor(private readonly aiService: AIService) {
    super();
  }

  async process(job: Job<any>) {
    const { chatId, userMessage } = job.data;
    await this.aiService.processUserMessage({ chatId, userMessage });
    return { status: 'ok' };
  }
}
