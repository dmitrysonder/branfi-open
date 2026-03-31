import 'tsconfig-paths/register';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '@src/app.module';
import { Logger } from 'nestjs-pino';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  await app.listen(process.env.BRANFI_PORT ?? 3000);
}
bootstrap();
