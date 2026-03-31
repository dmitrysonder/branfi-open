import { Body, Controller, HttpCode, Logger, Post } from '@nestjs/common';
import { PaymentsService } from '@src/payments/payments.service';
import { BotService } from '@src/bot/bot.service';
import { DbService } from '@src/db/db.service';
import { PaymentProvider, TransactionStatus, TransactionType } from '@prisma/client';

interface NowPaymentsIPN {
  payment_id: string;
  payment_status: string;
  pay_currency: string;
  actually_paid: number;
  actually_paid_at_fiat: number;
  order_id: string;
}

@Controller('api/payments')
export class PaymentsController {
  private readonly logger: Logger;
  constructor(
    private readonly payments: PaymentsService,
    private readonly bot: BotService,
    private readonly db: DbService,
  ) {
    this.logger = new Logger(PaymentsController.name);
  }

  @Post('nowpayments/ipn')
  @HttpCode(200)
  async handleNowPaymentsIPN(@Body() body: NowPaymentsIPN) {
    const paymentRequest = await this.db.paymentRequest.findUnique({
      where: { id: body.order_id },
    });

    if (!paymentRequest) {
      this.logger.error(`PaymentRequest not found: ${body.order_id}`);
      return { ok: false, error: 'PaymentRequest not found' };
    }
    const statusMap: Record<string, TransactionStatus> = {
      waiting: TransactionStatus.WAITING,
      confirming: TransactionStatus.CONFIRMING,
      confirmed: TransactionStatus.CONFIRMED,
      sending: TransactionStatus.SENDING,
      partially_paid: TransactionStatus.PARTIALLY_PAID,
      finished: TransactionStatus.FINISHED,
      failed: TransactionStatus.FAILED,
      expired: TransactionStatus.EXPIRED,
    } as const;

    const status = statusMap[body.payment_status] || TransactionStatus.PENDING;

    await this.payments.recordTransaction({
      paymentRequestId: body.order_id,
      providerPaymentId: body.payment_id,
      status,
      type: TransactionType.ONE_TIME,
      provider: PaymentProvider.NOWPAYMENTS,
      amountUsdCents: Math.round(body.actually_paid_at_fiat * 100),
      amountCrypto: body.actually_paid,
      currency: body.pay_currency,
      rawData: body,
    });

    if (body.actually_paid_at_fiat > 0) {
      const pr = await this.db.paymentRequest.findUnique({
        where: { id: body.order_id },
        include: { user: true },
      });
      if (pr && pr.user) {
        await this.bot.notifyPremiumActivated(pr.user);
      }
    }
    return { ok: true };
  }
}
