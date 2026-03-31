import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DbService } from '@src/db/db.service';
import {
  PaymentProvider,
  PaymentRequest,
  SubscriptionPlan,
  TransactionStatus,
} from '@prisma/client';
import { PaymentProviderStrategy } from '../payment-provider.interface';
import { ECurrencies } from '../payments.types';

@Injectable()
export class NowPaymentsProvider implements PaymentProviderStrategy {
  readonly provider = PaymentProvider.NOWPAYMENTS;
  private readonly logger = new Logger('NowPaymentsProvider');
  private readonly baseUrl = 'https://api.nowpayments.io/v1';
  private readonly apiKey: string;
  private readonly ipnCallbackUrl: string;

  constructor(
    private readonly db: DbService,
    private readonly config: ConfigService,
  ) {
    this.apiKey = this.config.getOrThrow<string>('NOWPAYMENTS_API_KEY');
    this.ipnCallbackUrl =
      this.config.getOrThrow<string>('WEBHOOK_DOMAIN') + '/api/payments/nowpayments/ipn';
  }

  async createPayment(
    paymentRequest: PaymentRequest,
    plan: SubscriptionPlan,
    params: { payCurrency: ECurrencies },
  ): Promise<PaymentRequest> {
    const payCurrency = params.payCurrency;

    let payAmount = plan.priceUsdCents / 100;

    if (payCurrency === ECurrencies.USDTTRC20 || payCurrency === ECurrencies.TRX) {
      payAmount = plan.priceUsdCents / 100 * 1.07;
    }

    const payload = {
      price_amount: plan.priceUsdCents / 100,
      price_currency: 'usd',
      pay_currency: payCurrency,
      ipn_callback_url: this.ipnCallbackUrl,
      order_id: paymentRequest.id,
      order_description: `${plan.months} month(s) BranFi Premium for user ${paymentRequest.userId}`,
    } as Record<string, unknown>;

    try {
      const url = `${this.baseUrl}/payment`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text();
        this.logger.error(`NOWPayments error: ${res.status} ${text}`);
        throw new Error('Failed to create payment with NOWPayments');
      }

      const json = (await res.json()) as any;

      const updated = await this.db.paymentRequest.update({
        where: { id: paymentRequest.id },
        data: {
          providerRequestId: json.payment_id?.toString(),
          status: TransactionStatus.WAITING,
          payAddress: json.pay_address,
          payCurrency: json.pay_currency ?? payCurrency,
          amountCrypto: json.pay_amount,
        },
      });

      return updated;
    } catch (e) {
      this.logger.error('createPayment failed', e);
      throw e;
    }
  }
}
