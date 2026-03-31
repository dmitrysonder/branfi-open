import { Controller, Get, Post, Body, Logger } from '@nestjs/common';
import { BotService } from '@src/bot/bot.service';

@Controller('api')
export class ApiController {
  private readonly logger = new Logger(ApiController.name);

  constructor(private readonly botService: BotService) {}

  @Get()
  healthcheck(): string {
    return 'OK';
  }

  @Post('webhook')
  async webhook(@Body() update: any) {
    try {
      await this.botService.handleUpdate(update);
      return 'OK';
    } catch (error) {
      this.logger.error('Webhook error:', error);
      throw error;
    }
  }
}
