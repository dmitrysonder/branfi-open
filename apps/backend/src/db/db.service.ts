import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class DbService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('db');
  async onModuleInit() {
    await this.$connect();
    // await this.topicUser.updateMany({
    //   data: {
    //     lastResponseAt: null,
    //   },
    // });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
