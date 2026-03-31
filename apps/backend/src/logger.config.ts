import { Params } from 'nestjs-pino';
import * as dotenv from 'dotenv';
dotenv.config();

export const loggerConfig: Params = {
  pinoHttp: {
    quietReqLogger: true,
    quietResLogger: true,
    autoLogging: false,
    level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
    transport:
      process.env.NODE_ENV !== 'production'
        ? {
            target: 'pino-pretty',
            options: { colorize: true, singleLine: true }, // Prettifies log output in dev
          }
        : undefined,
  },
};
