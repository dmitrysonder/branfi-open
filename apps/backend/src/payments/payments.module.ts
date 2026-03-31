import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PaymentsService } from './payments.service';
import { DbModule } from '@src/db/db.module';
import { UsersModule } from '@src/users/users.module';
import { NowPaymentsProvider } from './providers/now-payments.provider';

@Module({
  imports: [ConfigModule, DbModule, UsersModule],
  providers: [NowPaymentsProvider, PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {} 