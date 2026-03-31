import { PaymentRequest, PaymentProvider, SubscriptionPlan } from '@prisma/client';
import { ECurrencies } from './payments.types';

export interface PaymentProviderStrategy {
  readonly provider: PaymentProvider;
  createPayment(
    paymentRequest: PaymentRequest,
    plan: SubscriptionPlan,
    params: { payCurrency: ECurrencies },
  ): Promise<PaymentRequest>;
}
